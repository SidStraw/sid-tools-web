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
import { CHECKED, cellNumber, isNumeric, parseRows } from './shared';

const tone = (value: number): Tone => (value >= 0 ? 'good' : 'bad');

// ad-kpi-plan ---------------------------------------------------------------

const kpiFields = [
  { key: 'budget', label: '月廣告預算', kind: 'money', default: '50000', unit: '元', min: 0 },
  {
    key: 'cpc',
    label: '每次點擊成本 CPC',
    kind: 'money',
    default: '8',
    unit: '元',
    min: 0,
    hint: '可以小數，例如 6.5。',
  },
  {
    key: 'cvr',
    label: '轉換率',
    kind: 'percent',
    default: '2',
    unit: '%',
    min: 0,
    max: 100,
    hint: '點進網站的人有多少比例下單，1.5% 填 1.5。',
  },
  { key: 'aov', label: '客單價', kind: 'money', default: '1200', unit: '元', min: 0 },
  {
    key: 'margin',
    label: '毛利率',
    kind: 'percent',
    default: '50',
    unit: '%',
    min: 0,
    max: 100,
    hint: '營收扣掉商品成本、運費和平台抽成後剩下的比例。',
  },
] as const satisfies readonly FieldSpec[];

/** Share of per-order gross profit kept as a safety buffer before calling a plan healthy. */
const KPI_BUFFER = 0.3;

export const adKpiPlan: ToolSpec = {
  id: 'ad-kpi-plan',
  fields: kpiFields,
  compute(values) {
    const budget = readNumber(values, kpiFields, 'budget');
    const cpc = readNumber(values, kpiFields, 'cpc');
    const cvr = readNumber(values, kpiFields, 'cvr');
    const aov = readNumber(values, kpiFields, 'aov');
    const margin = readNumber(values, kpiFields, 'margin');
    if (cpc === 0) throw new InputError('「每次點擊成本 CPC」要大於 0。');
    if (cvr === 0) throw new InputError('「轉換率」要大於 0。');
    const clicks = budget / cpc;
    const orders = clicks * cvr;
    const revenue = orders * aov;
    const cpa = cpc / cvr;
    const grossPerOrder = aov * margin;
    const netPerOrder = grossPerOrder - cpa;
    const net = revenue * margin - budget;
    const status: Tone =
      grossPerOrder > 0 && netPerOrder >= grossPerOrder * KPI_BUFFER
        ? 'good'
        : netPerOrder > 0
          ? 'warn'
          : 'bad';
    const verdict = { good: '值得投', warn: '利潤偏薄', bad: '會虧錢' }[status];
    const safeGross = grossPerOrder * (1 - KPI_BUFFER);
    const ratioOrDash = (value: number, format: (v: number) => string) =>
      Number.isFinite(value) ? format(value) : '—';
    const steps = [-0.4, -0.2, 0, 0.2, 0.4];
    const label = (step: number) => (step === 0 ? '目前' : `${step > 0 ? '+' : ''}${step * 100}%`);
    const netAt = (cvrX: number, cpcX: number) => (budget / cpcX) * cvrX * aov * margin - budget;
    const notes: string[] = [];
    if (status === 'bad') {
      notes.push(
        margin === 0
          ? '毛利率是 0，每筆訂單都付不出廣告費。'
          : `CPA ${formatMoney(cpa)} 比每單毛利 ${formatMoney(grossPerOrder)} 高，每多一筆訂單虧 ${formatMoney(-netPerOrder)}。`,
      );
    } else {
      notes.push(
        status === 'good'
          ? `每單淨利是毛利的 ${formatPercent(netPerOrder / grossPerOrder)}，CPC 或轉換率變差一些也還有利潤。`
          : `每單淨利只有毛利的 ${formatPercent(netPerOrder / grossPerOrder)}，CPC 或轉換率稍微變差就會虧錢。`,
      );
    }
    if (grossPerOrder > 0)
      notes.push(
        `轉換率要達到 ${formatPercent(cpc / grossPerOrder, 2)} 才打平，CPC 不能超過 ${formatMoney(cvr * grossPerOrder)}。`,
      );
    return {
      metrics: [
        { label: '扣掉廣告費後的毛利', value: formatMoney(net), tone: status },
        { label: '判斷', value: verdict, tone: status, note: '每單淨利達每單毛利三成以上算值得投' },
        { label: '訂單數', value: formatNumber(orders, ' 筆') },
        { label: '到站點擊', value: formatNumber(clicks, ' 次') },
        { label: '營收', value: formatMoney(revenue) },
        { label: '每筆訂單取得成本 CPA', value: formatMoney(cpa), note: 'CPC ÷ 轉換率' },
        { label: '每單淨利', value: formatMoney(netPerOrder), tone: tone(netPerOrder) },
        { label: 'ROAS', value: budget > 0 ? formatTimes(revenue / budget) : '—' },
      ],
      tables: [
        {
          caption: '打平線與安全線',
          headers: ['指標', '目前', '打平線', '安全線（留三成毛利）'],
          rows: [
            ['CPA 上限', formatMoney(cpa), formatMoney(grossPerOrder), formatMoney(safeGross)],
            [
              '轉換率下限',
              formatPercent(cvr, 2),
              ratioOrDash(cpc / grossPerOrder, (v) => formatPercent(v, 2)),
              ratioOrDash(cpc / safeGross, (v) => formatPercent(v, 2)),
            ],
            [
              'CPC 上限',
              formatMoney(cpc),
              formatNumber(cvr * grossPerOrder, ' 元'),
              formatNumber(cvr * safeGross, ' 元'),
            ],
            [
              '客單價下限',
              formatMoney(aov),
              ratioOrDash(cpa / margin, formatMoney),
              ratioOrDash(cpa / (margin * (1 - KPI_BUFFER)), formatMoney),
            ],
          ],
        },
        {
          caption: '轉換率與 CPC 變動時的毛利（扣掉廣告費）',
          headers: ['轉換率＼CPC', ...steps.map(label)],
          rows: steps.map((s) => [
            `${label(s)}（${formatPercent(cvr * (1 + s), 2)}）`,
            ...steps.map((c) => formatMoney(netAt(cvr * (1 + s), cpc * (1 + c)))),
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '訂單數 = 預算 ÷ CPC × 轉換率；CPA = CPC ÷ 轉換率；每單淨利 = 客單價 × 毛利率 − CPA。',
    '「值得投」代表每單淨利至少是每單毛利的三成，留給 CPC 上漲或轉換率下滑的空間。',
    '各通路的 CPC 和轉換率差很多，請用你自己過去的投放數據。回購帶來的後續營收沒有算進去。',
  ],
};

// kol-roi --------------------------------------------------------------------

const kolFields = [
  {
    key: 'margin',
    label: '毛利率',
    kind: 'percent',
    default: '45',
    unit: '%',
    min: 0,
    max: 100,
    hint: '營收扣掉商品成本、運費和平台抽成後剩下的比例。',
  },
  {
    key: 'rows',
    label: 'KOL 合作明細',
    kind: 'textarea',
    default: '小安,30000,3000,120,96000\n阿凱,15000,1500,50,40000\nMia,50000,5000,90,72000',
    rows: 6,
    hint: '每行一位：名稱、合作費、贈品成本、訂單數、營收，用逗號或 Tab 分隔。',
  },
] as const satisfies readonly FieldSpec[];

/** ROI at or above this keeps a creator on the renewal list. */
const KOL_RENEW = 0.3;

export const kolRoi: ToolSpec = {
  id: 'kol-roi',
  fields: kolFields,
  compute(values) {
    const margin = readNumber(values, kolFields, 'margin');
    const rows = parseRows(readText(values, 'rows')).filter(
      (row, index) => !(index === 0 && !isNumeric(row.cells[1])),
    );
    if (rows.length === 0) throw new InputError('請在「KOL 合作明細」填至少一位 KOL。');
    if (rows.length > 100) throw new InputError('「KOL 合作明細」最多 100 行。');
    const kols = rows.map((row) => {
      if (row.cells.length < 5)
        throw new InputError(`第 ${row.line} 行要有 5 欄：名稱、合作費、贈品成本、訂單數、營收。`);
      const name = row.cells[0] || `第 ${row.line} 行`;
      const fee = cellNumber(row, 1, '合作費', { min: 0 });
      const gift = cellNumber(row, 2, '贈品成本', { min: 0 });
      const orders = cellNumber(row, 3, '訂單數', { min: 0 });
      const revenue = cellNumber(row, 4, '營收', { min: 0 });
      const cost = fee + gift;
      const net = revenue * margin - cost;
      const roi = cost > 0 ? net / cost : Number.NaN;
      return { name, cost, orders, revenue, net, roi };
    });
    const verdict = (roi: number, net: number) =>
      Number.isNaN(roi)
        ? net >= 0
          ? '續約'
          : '不續約'
        : roi >= KOL_RENEW
          ? '續約'
          : roi >= 0
            ? '再觀察'
            : '不續約';
    const cost = kols.reduce((sum, k) => sum + k.cost, 0);
    const revenue = kols.reduce((sum, k) => sum + k.revenue, 0);
    const orders = kols.reduce((sum, k) => sum + k.orders, 0);
    const net = revenue * margin - cost;
    const roi = cost > 0 ? net / cost : Number.NaN;
    const status: Tone = Number.isNaN(roi)
      ? tone(net)
      : roi >= KOL_RENEW
        ? 'good'
        : roi >= 0
          ? 'warn'
          : 'bad';
    const names = (v: string) =>
      kols
        .filter((k) => verdict(k.roi, k.net) === v)
        .map((k) => k.name)
        .join('、');
    const notes: string[] = [];
    if (margin === 0) notes.push('毛利率是 0，任何合作都回收不了成本。');
    for (const [v, text] of [
      ['續約', 'ROI 達 30% 以上，可以續約'],
      ['再觀察', 'ROI 在 0 到 30% 之間，有賺但不多，建議降低合作費或改成分潤'],
      ['不續約', '毛利付不起合作費和贈品，不建議續約'],
    ] as const) {
      const list = names(v);
      if (list) notes.push(`${list}：${text}。`);
    }
    return {
      metrics: [
        {
          label: '整體 ROI',
          value: Number.isNaN(roi) ? '—' : formatPercent(roi),
          tone: status,
          note: '（營收 × 毛利率 − 合作成本）÷ 合作成本',
        },
        { label: '整體淨利', value: formatMoney(net), tone: tone(net) },
        { label: '合作總成本', value: formatMoney(cost) },
        { label: '帶來營收', value: formatMoney(revenue) },
        {
          label: '損益兩平營收',
          value: margin > 0 ? formatMoney(cost / margin) : '無法打平',
          note: '合作成本 ÷ 毛利率',
        },
        { label: '每筆訂單取得成本', value: orders > 0 ? formatMoney(cost / orders) : '—' },
      ],
      tables: [
        {
          caption: '各 KOL 合作成效',
          headers: ['KOL', '合作成本', '營收', '淨利', 'ROI', '損益兩平營收', '每單成本', '判斷'],
          rows: kols.map((k) => [
            k.name,
            formatMoney(k.cost),
            formatMoney(k.revenue),
            formatMoney(k.net),
            Number.isNaN(k.roi) ? '—' : formatPercent(k.roi),
            margin > 0 ? formatMoney(k.cost / margin) : '—',
            k.orders > 0 ? formatMoney(k.cost / k.orders) : '—',
            verdict(k.roi, k.net),
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '合作成本 = 合作費 + 贈品成本，贈品用你的進貨成本計算，不用售價。',
    'ROI 30% 以上建議續約，0 到 30% 再觀察，負數不續約。',
    '營收用追蹤碼或折扣碼歸因的數字；沒有追蹤到的品牌效益和回購沒有算進去。',
  ],
};

// ltv-cac --------------------------------------------------------------------

const ltvFields = [
  { key: 'aov', label: '客單價', kind: 'money', default: '1200', unit: '元', min: 0 },
  {
    key: 'frequency',
    label: '每年購買次數',
    kind: 'number',
    default: '3',
    unit: '次',
    min: 0,
    max: 365,
  },
  {
    key: 'years',
    label: '顧客留存年數',
    kind: 'number',
    default: '2',
    unit: '年',
    min: 0,
    max: 50,
    hint: '顧客從第一次購買到不再回購，平均多久。',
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
    key: 'cac',
    label: '獲客成本 CAC',
    kind: 'money',
    default: '800',
    unit: '元',
    min: 0,
    hint: '取得一位新顧客平均花的行銷費用。',
  },
] as const satisfies readonly FieldSpec[];

interface LtvInput {
  aov: number;
  frequency: number;
  years: number;
  margin: number;
  cac: number;
}

function ltvOf(input: LtvInput) {
  const monthlyGross = (input.aov * input.frequency * input.margin) / 12;
  const ltv = monthlyGross * 12 * input.years;
  const ratio = input.cac > 0 ? ltv / input.cac : Number.POSITIVE_INFINITY;
  const payback =
    input.cac === 0 ? 0 : monthlyGross > 0 ? input.cac / monthlyGross : Number.POSITIVE_INFINITY;
  return { ltv, ratio, payback, monthlyGross };
}

const formatMonths = (months: number) =>
  Number.isFinite(months) ? `${months.toFixed(1)} 個月` : '無法回本';

export const ltvCac: ToolSpec = {
  id: 'ltv-cac',
  fields: ltvFields,
  compute(values) {
    const input: LtvInput = {
      aov: readNumber(values, ltvFields, 'aov'),
      frequency: readNumber(values, ltvFields, 'frequency'),
      years: readNumber(values, ltvFields, 'years'),
      margin: readNumber(values, ltvFields, 'margin'),
      cac: readNumber(values, ltvFields, 'cac'),
    };
    const base = ltvOf(input);
    const status: Tone = base.ratio >= 3 ? 'good' : base.ratio >= 1 ? 'warn' : 'bad';
    const ratioText = Number.isFinite(base.ratio) ? formatTimes(base.ratio) : '—';
    const scenarios: [string, LtvInput][] = [
      ['目前', input],
      ['客單價提高 10%', { ...input, aov: input.aov * 1.1 }],
      ['每年多買 1 次', { ...input, frequency: input.frequency + 1 }],
      ['多留存 1 年', { ...input, years: input.years + 1 }],
      ['毛利率提高 5 個百分點', { ...input, margin: Math.min(1, input.margin + 0.05) }],
      ['獲客成本降低 20%', { ...input, cac: input.cac * 0.8 }],
    ];
    const notes: string[] = [];
    if (input.cac === 0) notes.push('獲客成本是 0，LTV/CAC 無法計算。');
    else if (status === 'good')
      notes.push(`LTV 是 CAC 的 ${ratioText}，達到 3 倍以上，獲客花費回收得回來。`);
    else if (status === 'warn')
      notes.push(
        `LTV 是 CAC 的 ${ratioText}，低於 3 倍，扣掉營運成本後可能所剩不多；CAC 最好壓在 ${formatMoney(base.ltv / 3)} 以下。`,
      );
    else notes.push(`LTV 比 CAC 低，每取得一位顧客虧 ${formatMoney(input.cac - base.ltv)}。`);
    if (input.cac > 0 && base.payback > input.years * 12)
      notes.push('回本月數比顧客留存時間還長，顧客在回本前就流失了。');
    return {
      metrics: [
        { label: '顧客終身價值 LTV', value: formatMoney(base.ltv), note: '以毛利計算' },
        { label: 'LTV/CAC', value: ratioText, tone: status, note: '3 倍以上算健康' },
        {
          label: '回本月數',
          value: input.cac === 0 ? '—' : formatMonths(base.payback),
          note: 'CAC ÷ 每月毛利',
        },
        {
          label: '終身營收',
          value: formatMoney(input.aov * input.frequency * input.years),
        },
        { label: 'CAC 上限', value: formatMoney(base.ltv / 3), note: '維持 LTV/CAC 3 倍' },
      ],
      tables: [
        {
          caption: '改善方向比較',
          headers: ['情境', 'LTV', 'LTV/CAC', '回本月數'],
          rows: scenarios.map(([name, s]) => {
            const r = ltvOf(s);
            return [
              name,
              formatMoney(r.ltv),
              Number.isFinite(r.ratio) ? formatTimes(r.ratio) : '—',
              s.cac === 0 ? '—' : formatMonths(r.payback),
            ];
          }),
        },
      ],
      notes,
    };
  },
  limits: [
    'LTV = 客單價 × 每年購買次數 × 留存年數 × 毛利率，以毛利計算，沒有折現。',
    '回本月數 = 獲客成本 ÷（客單價 × 每年購買次數 × 毛利率 ÷ 12）。',
    '假設每位顧客在留存期間穩定購買；實際上回購會隨時間遞減，請用你的會員資料估算平均值。',
  ],
};

// booth-pnl ------------------------------------------------------------------

const boothFields = [
  { key: 'booth', label: '攤位費', kind: 'money', default: '8000', unit: '元', min: 0 },
  { key: 'days', label: '擺攤天數', kind: 'integer', default: '2', unit: '天', min: 1, max: 60 },
  { key: 'staff', label: '顧攤人數', kind: 'integer', default: '2', unit: '人', min: 1, max: 50 },
  { key: 'wage', label: '每人日薪', kind: 'money', default: '1800', unit: '元', min: 0 },
  {
    key: 'hours',
    label: '每天顧攤時數',
    kind: 'number',
    default: '9',
    unit: '小時',
    min: 0.5,
    max: 24,
  },
  { key: 'setup', label: '物料與佈置', kind: 'money', default: '4500', unit: '元', min: 0 },
  { key: 'transport', label: '交通與貨運', kind: 'money', default: '2500', unit: '元', min: 0 },
  { key: 'sampleCost', label: '每份試吃成本', kind: 'money', default: '12', unit: '元', min: 0 },
  {
    key: 'samples',
    label: '試吃份數',
    kind: 'integer',
    default: '400',
    unit: '份',
    min: 0,
  },
  { key: 'price', label: '主打商品售價', kind: 'money', default: '350', unit: '元', min: 0 },
  {
    key: 'margin',
    label: '主打商品毛利率',
    kind: 'percent',
    default: '55',
    unit: '%',
    min: 0,
    max: 100,
  },
  {
    key: 'visitors',
    label: '經過攤位人數',
    kind: 'integer',
    default: '3000',
    unit: '人',
    min: 0,
    hint: '所有擺攤天數的合計。',
  },
  {
    key: 'conversion',
    label: '現場成交率',
    kind: 'percent',
    default: '8',
    unit: '%',
    min: 0,
    max: 100,
    hint: '經過的人買一份的比例。',
  },
  {
    key: 'leadRate',
    label: '留名單率',
    kind: 'percent',
    default: '10',
    unit: '%',
    min: 0,
    max: 100,
    hint: '經過的人留下聯絡方式或加入 LINE 的比例。',
  },
  {
    key: 'leadConversion',
    label: '名單後續成交率',
    kind: 'percent',
    default: '15',
    unit: '%',
    min: 0,
    max: 100,
  },
  { key: 'leadAov', label: '名單後續客單價', kind: 'money', default: '900', unit: '元', min: 0 },
  {
    key: 'leadMargin',
    label: '名單後續毛利率',
    kind: 'percent',
    default: '50',
    unit: '%',
    min: 0,
    max: 100,
  },
] as const satisfies readonly FieldSpec[];

export const boothPnl: ToolSpec = {
  id: 'booth-pnl',
  fields: boothFields,
  compute(values) {
    const n = (key: (typeof boothFields)[number]['key']) => readNumber(values, boothFields, key);
    const days = n('days');
    const staff = n('staff');
    const labor = staff * n('wage') * days;
    const sampling = n('sampleCost') * n('samples');
    const items: [string, number][] = [
      ['攤位費', n('booth')],
      ['人力', labor],
      ['物料與佈置', n('setup')],
      ['交通與貨運', n('transport')],
      ['試吃', sampling],
    ];
    const fixed = items.reduce((sum, [, v]) => sum + v, 0);
    const unitGross = n('price') * n('margin');
    const visitors = n('visitors');
    const conversion = n('conversion');
    const onSite = (rate: number) => visitors * rate * unitGross;
    const leads = visitors * n('leadRate');
    const leadValue = leads * n('leadConversion') * n('leadAov') * n('leadMargin');
    const result = (rate: number) => onSite(rate) + leadValue - fixed;
    const real = result(conversion);
    const personHours = staff * n('hours') * days;
    const unitsToBreakEven = unitGross > 0 ? Math.ceil(fixed / unitGross) : Number.NaN;
    const unitsWithLeads =
      unitGross > 0 ? Math.max(0, Math.ceil((fixed - leadValue) / unitGross)) : Number.NaN;
    const rateText = (units: number) =>
      Number.isNaN(units) ? '無法回本' : visitors > 0 ? formatPercent(units / visitors, 2) : '—';
    const notes: string[] = [];
    if (unitGross === 0) notes.push('主打商品毛利是 0，賣再多都回收不了固定成本。');
    else if (real < 0)
      notes.push(
        `扣掉固定成本後虧 ${formatMoney(-real)}；成交率要達到 ${rateText(unitsWithLeads)} 才回本。`,
      );
    else if (onSite(conversion) < fixed)
      notes.push(
        `只看現場銷售會虧 ${formatMoney(fixed - onSite(conversion))}，要靠名單的後續成交才回本。`,
      );
    else notes.push(`現場銷售就能回本，名單價值 ${formatMoney(leadValue)} 是額外收穫。`);
    if (fixed > 0 && labor / fixed >= 0.4)
      notes.push(`人力占固定成本 ${formatPercent(labor / fixed)}，減少顧攤人數影響最大。`);
    const multipliers = [0.5, 0.75, 1, 1.25, 1.5];
    return {
      metrics: [
        {
          label: '真實回收',
          value: formatMoney(real),
          tone: tone(real),
          note: '現場毛利 + 名單價值 − 固定成本',
        },
        { label: '現場毛利', value: formatMoney(onSite(conversion)) },
        { label: '名單價值', value: formatMoney(leadValue), note: `${formatNumber(leads)} 筆名單` },
        { label: '固定成本', value: formatMoney(fixed) },
        {
          label: '每人每小時多賺',
          value: personHours > 0 ? formatMoney(real / personHours) : '—',
          note: `共 ${formatNumber(personHours)} 人時，已扣日薪`,
        },
        {
          label: '回本份數',
          value: Number.isNaN(unitsToBreakEven) ? '無法回本' : `${unitsToBreakEven} 份`,
          note: '只看現場銷售',
        },
        {
          label: '所需成交率',
          value: rateText(unitsToBreakEven),
          note: `算進名單價值是 ${rateText(unitsWithLeads)}`,
        },
      ],
      tables: [
        {
          caption: '固定成本拆解',
          headers: ['項目', '金額', '占比'],
          rows: [
            ...items.map(([label, v]) => [
              label,
              formatMoney(v),
              fixed > 0 ? formatPercent(v / fixed) : '—',
            ]),
            ['合計', formatMoney(fixed), fixed > 0 ? '100.0%' : '—'],
          ],
        },
        {
          caption: '成交率變動時的回收',
          headers: ['現場成交率', '售出份數', '現場毛利', '真實回收'],
          rows: multipliers.map((m) => [
            formatPercent(conversion * m, 2),
            formatNumber(visitors * conversion * m, ' 份'),
            formatMoney(onSite(conversion * m)),
            formatMoney(result(conversion * m)),
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '固定成本 = 攤位費 + 人數 × 日薪 × 天數 + 物料佈置 + 交通貨運 + 每份試吃成本 × 份數。',
    '名單價值 = 經過人數 × 留名單率 × 後續成交率 × 後續客單價 × 後續毛利率，只算第一次回購。',
    '假設每位成交的顧客買一份主打商品；加購和多件購買請調高售價。',
  ],
};

// hourly-rate ----------------------------------------------------------------

const hourlyFields = [
  { key: 'target', label: '目標年薪', kind: 'money', default: '1000000', unit: '元', min: 0 },
  {
    key: 'hoursPerDay',
    label: '每天工時',
    kind: 'number',
    default: '8',
    unit: '小時',
    min: 0.5,
    max: 24,
  },
  {
    key: 'daysPerWeek',
    label: '每週工作天數',
    kind: 'number',
    default: '5',
    unit: '天',
    min: 0.5,
    max: 7,
  },
  {
    key: 'weeks',
    label: '一年工作週數',
    kind: 'number',
    default: '52',
    unit: '週',
    min: 1,
    max: 52,
    hint: '扣掉休假週數，例如休兩週填 50。',
  },
  { key: 'current', label: '現在時薪', kind: 'money', default: '300', unit: '元', min: 0 },
  {
    key: 'attendees',
    label: '會議人數',
    kind: 'integer',
    default: '6',
    unit: '人',
    min: 0,
    max: 1000,
  },
  {
    key: 'meetingHours',
    label: '會議時數',
    kind: 'number',
    default: '1',
    unit: '小時',
    min: 0,
    max: 24,
  },
  {
    key: 'minimumWage',
    label: '最低工資時薪',
    kind: 'money',
    default: '196',
    unit: '元',
    min: 0,
    hint: '2026 年為 196 元，2027 年 1 月 1 日起調為 205 元。',
  },
] as const satisfies readonly FieldSpec[];

export const hourlyRate: ToolSpec = {
  id: 'hourly-rate',
  fields: hourlyFields,
  compute(values) {
    const n = (key: (typeof hourlyFields)[number]['key']) => readNumber(values, hourlyFields, key);
    const target = n('target');
    const hoursPerDay = n('hoursPerDay');
    const daysPerWeek = n('daysPerWeek');
    const weeks = n('weeks');
    const current = n('current');
    const minimumWage = n('minimumWage');
    if (hoursPerDay * daysPerWeek > 168) throw new InputError('每週工時不能超過 168 小時。');
    const yearlyHours = hoursPerDay * daysPerWeek * weeks;
    const required = target / yearlyHours;
    const currentAnnual = current * yearlyHours;
    const weeklyHours = hoursPerDay * daysPerWeek;
    const neededWeekly = current > 0 ? target / current / weeks : Number.POSITIVE_INFINITY;
    const meeting = current * n('attendees') * n('meetingHours');
    const notes: string[] = [];
    if (current >= required)
      notes.push(
        `現在時薪 ${formatMoney(current)} 已經達到目標，照現在工時一年收入 ${formatMoney(currentAnnual)}。`,
      );
    else {
      notes.push(
        `照現在工時一年收入 ${formatMoney(currentAnnual)}，離目標還差 ${formatMoney(target - currentAnnual)}。`,
      );
      notes.push(
        `第一條路：時薪提高 ${formatPercent(required / current - 1)} 到 ${formatMoney(required)}，工時不變。`,
      );
      notes.push(
        Number.isFinite(neededWeekly)
          ? neededWeekly > 168
            ? '第二條路行不通：維持現在時薪，一週 168 小時也賺不到目標年薪。'
            : `第二條路：維持現在時薪，每週要工作 ${formatNumber(neededWeekly)} 小時，比現在多 ${formatNumber(neededWeekly - weeklyHours)} 小時。`
          : '現在時薪是 0，無法用拉長工時達到目標。',
      );
    }
    if (required < minimumWage)
      notes.push(`所需時薪低於最低工資 ${formatMoney(minimumWage)}，目標年薪可以再設高一點。`);
    if (current > 0 && current < minimumWage)
      notes.push(`現在時薪低於最低工資 ${formatMoney(minimumWage)}。`);
    const hoursOptions = [4, 6, 8, 10];
    const dayOptions = [4, 5, 6];
    return {
      metrics: [
        {
          label: '所需時薪',
          value: formatMoney(required),
          ...(required < minimumWage ? { tone: 'warn' as const } : {}),
          note: '目標年薪 ÷ 一年工時',
        },
        { label: '所需日薪', value: formatMoney(required * hoursPerDay) },
        { label: '所需月收', value: formatMoney(target / 12) },
        { label: '一年工時', value: formatNumber(yearlyHours, ' 小時') },
        {
          label: '照現在時薪的年收入',
          value: formatMoney(currentAnnual),
          tone: currentAnnual >= target ? 'good' : 'bad',
        },
        {
          label: '維持時薪所需週工時',
          value: Number.isFinite(neededWeekly) ? formatNumber(neededWeekly, ' 小時') : '—',
          note: `現在每週 ${formatNumber(weeklyHours)} 小時`,
        },
        {
          label: '每場會議人力成本',
          value: formatMoney(meeting),
          note: `每週一場，一年 ${formatMoney(meeting * weeks)}`,
        },
      ],
      tables: [
        {
          caption: `不同工時下達到 ${formatMoney(target)} 的所需時薪`,
          headers: ['每天工時', '每週天數', '一年工時', '所需時薪', '對照最低工資'],
          rows: hoursOptions.flatMap((h) =>
            dayOptions.map((d) => {
              const hours = h * d * weeks;
              const rate = target / hours;
              return [
                `${h} 小時`,
                `${d} 天`,
                formatNumber(hours, ' 小時'),
                formatMoney(rate),
                rate < minimumWage ? '低於最低工資' : '—',
              ];
            }),
          ),
        },
      ],
      notes,
    };
  },
  limits: [
    '時薪 = 年薪 ÷（每天工時 × 每週天數 × 一年工作週數），沒有扣稅、勞健保和接案空檔。',
    '會議成本用現在時薪計算，代表與會者這段時間的人力價值。',
    '最低工資每年可能調整，請照勞動部公告修改。',
  ],
  sources: [
    {
      label: '勞動部：116 年 1 月 1 日起每小時最低工資調升至 205 元',
      url: 'https://www.mol.gov.tw/1607/1632/1633/99195/',
      checked: CHECKED,
    },
    {
      label: '行政院：最低工資連 11 年調漲',
      url: 'https://www.ey.gov.tw/Page/9277F759E41CCD91/59848ab4-676b-41b7-898e-9f5207325f0a',
      checked: CHECKED,
    },
  ],
};

// cashflow-forecast ----------------------------------------------------------

const monthOptions = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1),
  label: `${i + 1} 月`,
}));

const cashflowFields = [
  { key: 'opening', label: '期初現金', kind: 'money', default: '200000', unit: '元' },
  { key: 'revenue', label: '平均月營收', kind: 'money', default: '800000', unit: '元', min: 0 },
  {
    key: 'margin',
    label: '毛利率',
    kind: 'percent',
    default: '45',
    unit: '%',
    min: 0,
    max: 100,
    hint: '營收扣掉進貨成本後剩下的比例。',
  },
  {
    key: 'fixed',
    label: '每月固定支出',
    kind: 'money',
    default: '330000',
    unit: '元',
    min: 0,
    hint: '人事、租金、廣告等每月都要付的錢。',
  },
  {
    key: 'payoutDays',
    label: '平台撥款天數',
    kind: 'integer',
    default: '15',
    unit: '天',
    min: 0,
    max: 120,
    hint: '從賣出到錢進帳戶平均幾天。',
  },
  {
    key: 'leadMonths',
    label: '進貨提前付款月數',
    kind: 'integer',
    default: '2',
    unit: '個月',
    min: 0,
    max: 6,
    hint: '貨要在賣出前幾個月先付款，當月付填 0。',
  },
  { key: 'start', label: '起始月份', kind: 'select', default: '1', options: monthOptions },
  {
    key: 'season',
    label: '季節係數',
    kind: 'text',
    default: '0.9, 0.8, 1, 1, 1, 0.9, 0.9, 1, 1, 1.1, 1.6, 1.5',
    wide: true,
    hint: '1 到 12 月各一個數字，1 代表平均月營收，1.5 代表多五成。',
  },
] as const satisfies readonly FieldSpec[];

function readSeason(text: string): number[] {
  const parts = text
    .split(/[\s,，、]+/)
    .map((p) => p.trim())
    .filter((p) => p !== '');
  if (parts.length !== 12)
    throw new InputError(`「季節係數」要填 12 個數字，目前有 ${parts.length} 個。`);
  return parts.map((p, i) => {
    const value = Number(p);
    if (!Number.isFinite(value)) throw new InputError(`「季節係數」第 ${i + 1} 個要填數字。`);
    if (value < 0 || value > 10) throw new InputError(`「季節係數」第 ${i + 1} 個要介於 0 到 10。`);
    return value;
  });
}

export const cashflowForecast: ToolSpec = {
  id: 'cashflow-forecast',
  fields: cashflowFields,
  compute(values) {
    const opening = readNumber(values, cashflowFields, 'opening');
    const base = readNumber(values, cashflowFields, 'revenue');
    const margin = readNumber(values, cashflowFields, 'margin');
    const fixed = readNumber(values, cashflowFields, 'fixed');
    const payoutDays = readNumber(values, cashflowFields, 'payoutDays');
    const lead = readNumber(values, cashflowFields, 'leadMonths');
    const start = Number(readText(values, 'start'));
    if (!Number.isInteger(start) || start < 1 || start > 12)
      throw new InputError('請選擇「起始月份」。');
    const season = readSeason(readText(values, 'season'));
    // Month offset i (may be negative or beyond 11) → calendar month index 0..11.
    const calendar = (i: number) => (((start - 1 + i) % 12) + 12) % 12;
    const revenueAt = (i: number) => base * season[calendar(i)]!;
    const shift = Math.floor(payoutDays / 30);
    const carry = (payoutDays % 30) / 30;
    const rows: string[][] = [];
    let balance = opening;
    let low = { value: Number.POSITIVE_INFINITY, index: 0 };
    let high = { value: Number.NEGATIVE_INFINITY, index: 0 };
    const negative: number[] = [];
    for (let i = 0; i < 12; i++) {
      const sales = revenueAt(i);
      const cashIn = revenueAt(i - shift) * (1 - carry) + revenueAt(i - shift - 1) * carry;
      const purchase = revenueAt(i + lead) * (1 - margin);
      const net = cashIn - purchase - fixed;
      balance += net;
      if (balance < low.value) low = { value: balance, index: i };
      if (balance > high.value) high = { value: balance, index: i };
      if (balance < 0) negative.push(i);
      rows.push([
        `${calendar(i) + 1} 月`,
        formatMoney(sales),
        formatMoney(cashIn),
        formatMoney(purchase),
        formatMoney(fixed),
        formatMoney(net),
        formatMoney(balance),
      ]);
    }
    const monthName = (i: number) => `${calendar(i) + 1} 月`;
    const notes: string[] = [];
    if (negative.length > 0) {
      notes.push(
        `${negative.map(monthName).join('、')}月底現金是負的，最多缺 ${formatMoney(-low.value)}，要在 ${monthName(negative[0]!)}前準備好資金。`,
      );
    } else {
      notes.push(
        `12 個月現金都是正的，最低點在 ${monthName(low.index)}，還有 ${formatMoney(low.value)}。`,
      );
    }
    let peakPayment = { value: 0, index: 0 };
    for (let i = 0; i < 12; i++) {
      const purchase = revenueAt(i + lead) * (1 - margin);
      if (purchase > peakPayment.value) peakPayment = { value: purchase, index: i };
    }
    if (lead > 0 && peakPayment.value > base * (1 - margin) * 1.2)
      notes.push(
        `${monthName(peakPayment.index)}要先付 ${formatMoney(peakPayment.value)} 備貨，比平常多 ${formatPercent(peakPayment.value / (base * (1 - margin)) - 1)}。`,
      );
    return {
      metrics: [
        {
          label: '最低現金餘額',
          value: formatMoney(low.value),
          tone: low.value >= 0 ? 'good' : 'bad',
          note: `${monthName(low.index)}月底`,
        },
        {
          label: '最高現金餘額',
          value: formatMoney(high.value),
          note: `${monthName(high.index)}月底`,
        },
        { label: '12 個月後現金', value: formatMoney(balance), tone: tone(balance - opening) },
        {
          label: '現金轉負的月數',
          value: `${negative.length} 個月`,
          tone: negative.length > 0 ? 'bad' : 'good',
        },
      ],
      tables: [
        {
          caption: '逐月現金流',
          headers: ['月份', '營收', '入帳', '進貨付款', '固定支出', '淨現金流', '月底現金'],
          rows,
        },
      ],
      notes,
    };
  },
  limits: [
    '每月營收 = 平均月營收 × 當月季節係數；促銷檔期請用季節係數表示。',
    '營收依撥款天數延後入帳，以 30 天為一個月拆分；預測期之前的月份也照季節係數推算營收。',
    '進貨成本 = 營收 ×（1 − 毛利率），在賣出前的指定月數付清；退貨、稅金和貸款沒有算進去。',
  ],
};

export const tools: readonly ToolSpec[] = [
  adKpiPlan,
  kolRoi,
  ltvCac,
  boothPnl,
  hourlyRate,
  cashflowForecast,
];
