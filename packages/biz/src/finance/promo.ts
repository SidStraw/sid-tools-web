import {
  formatMoney,
  formatNumber,
  formatPercent,
  formatTimes,
  InputError,
  readNumber,
  readText,
  type FieldSpec,
  type ResultTable,
  type ToolSpec,
} from '../format';
import { cellNumber, CHECKED, isNumeric, parseRows, type Row } from './shared';

/* ------------------------------------------------------------------ */
/* coupon-roi                                                          */
/* ------------------------------------------------------------------ */

const couponFields = [
  {
    key: 'type',
    label: '折扣方式',
    kind: 'select',
    default: 'fixed',
    options: [
      { value: 'fixed', label: '折抵固定金額' },
      { value: 'percent', label: '打折（百分比）' },
    ],
  },
  {
    key: 'amount',
    label: '折抵金額',
    kind: 'money',
    default: '150',
    unit: '元',
    min: 0,
    hint: '折扣方式選「折抵固定金額」時使用。',
  },
  {
    key: 'percent',
    label: '折扣幅度',
    kind: 'percent',
    default: '10',
    unit: '% off',
    min: 0,
    max: 99,
    hint: '折扣方式選「打折」時使用，打九折填 10。',
  },
  { key: 'issued', label: '發出張數', kind: 'integer', default: '2000', unit: '張', min: 0 },
  {
    key: 'redemption',
    label: '使用率',
    kind: 'percent',
    default: '15',
    unit: '%',
    min: 0,
    max: 100,
  },
  {
    key: 'incremental',
    label: '增量訂單比例',
    kind: 'percent',
    default: '40',
    unit: '%',
    min: 0,
    max: 100,
    hint: '用券的訂單裡，沒有券就不會下單的比例。',
  },
  { key: 'aov', label: '平常客單價', kind: 'money', default: '1200', unit: '元', min: 1 },
  {
    key: 'couponAov',
    label: '用券訂單客單價',
    kind: 'money',
    default: '1300',
    unit: '元',
    min: 1,
    hint: '折扣前金額。有滿額門檻時通常比平常高。',
  },
  {
    key: 'margin',
    label: '毛利率',
    kind: 'percent',
    default: '45',
    unit: '%',
    min: 1,
    max: 100,
  },
] as const satisfies readonly FieldSpec[];

interface CouponOutcome {
  discount: number;
  cost: number;
  gain: number;
  net: number;
  roi: number;
  /** Incremental orders needed for net = 0. */
  breakevenOrders: number;
}

function couponOutcome(
  discount: number,
  redeemed: number,
  incrementalShare: number,
  aov: number,
  couponAov: number,
  margin: number,
): CouponOutcome {
  const incrementalOrders = redeemed * incrementalShare;
  const baseOrders = redeemed - incrementalOrders;
  const upsell = (couponAov - aov) * margin;
  const gain = incrementalOrders * couponAov * margin + baseOrders * upsell;
  const cost = redeemed * discount;
  const net = gain - cost;
  const breakevenOrders = Math.max(0, (redeemed * (discount - upsell)) / (aov * margin));
  return { discount, cost, gain, net, roi: cost > 0 ? net / cost : Number.NaN, breakevenOrders };
}

export const couponRoi: ToolSpec = {
  id: 'coupon-roi',
  fields: couponFields,
  compute(values) {
    const type = readText(values, 'type') === 'percent' ? 'percent' : 'fixed';
    const amount = readNumber(values, couponFields, 'amount');
    const percent = readNumber(values, couponFields, 'percent');
    const issued = readNumber(values, couponFields, 'issued');
    const redemption = readNumber(values, couponFields, 'redemption');
    const incremental = readNumber(values, couponFields, 'incremental');
    const aov = readNumber(values, couponFields, 'aov');
    const couponAov = readNumber(values, couponFields, 'couponAov');
    const margin = readNumber(values, couponFields, 'margin');

    const discount = type === 'fixed' ? amount : couponAov * percent;
    if (discount <= 0)
      throw new InputError(type === 'fixed' ? '「折抵金額」要大於 0。' : '「折扣幅度」要大於 0。');
    if (discount >= couponAov) throw new InputError('折扣金額要小於「用券訂單客單價」。');
    const redeemed = issued * redemption;
    if (redeemed === 0) throw new InputError('「發出張數」和「使用率」都要大於 0。');

    const result = couponOutcome(discount, redeemed, incremental, aov, couponAov, margin);
    const neededOrders = Math.ceil(result.breakevenOrders - 1e-9);
    const neededShare = result.breakevenOrders / redeemed;
    const couponMargin = (couponAov * margin - discount) / (couponAov - discount);

    const steps = type === 'fixed' ? [50, 100, 150, 200, 300] : [0.05, 0.1, 0.15, 0.2, 0.3];
    const scan = steps
      .map((step) => {
        const d = type === 'fixed' ? step : couponAov * step;
        if (d >= couponAov) return undefined;
        const o = couponOutcome(d, redeemed, incremental, aov, couponAov, margin);
        return [
          type === 'fixed' ? `折 ${formatMoney(step)}` : `${formatPercent(step, 0)} off`,
          formatMoney(o.net),
          formatPercent(o.roi),
          formatPercent(Math.min(o.breakevenOrders / redeemed, 9.99)),
        ];
      })
      .filter((row): row is string[] => row !== undefined);

    const notes: string[] = [];
    if (neededShare > 1)
      notes.push('就算每一筆用券訂單都是新增的，這張券也回不了本，請降低折扣或提高門檻。');
    else if (result.net >= 0)
      notes.push(
        `增量訂單比例只要有 ${formatPercent(neededShare)} 就能回本，你目前估 ${formatPercent(incremental)}。`,
      );
    else
      notes.push(
        `增量訂單比例要到 ${formatPercent(neededShare)} 才回本，你目前估 ${formatPercent(incremental)}，這張券在虧錢。`,
      );
    if (couponMargin < margin / 2)
      notes.push(`用券訂單的毛利率掉到 ${formatPercent(couponMargin)}，不到平常的一半。`);

    return {
      metrics: [
        {
          label: '折扣券 ROI',
          value: formatPercent(result.roi),
          tone: result.net >= 0 ? 'good' : 'bad',
          note: '（增量毛利 − 折扣成本）÷ 折扣成本',
        },
        {
          label: '扣掉折扣後的增量毛利',
          value: formatMoney(result.net),
          tone: result.net >= 0 ? 'good' : 'bad',
        },
        {
          label: '折扣成本',
          value: formatMoney(result.cost),
          note: `${formatNumber(redeemed)} 張 × ${formatMoney(discount)}`,
        },
        {
          label: '回本需要的增量訂單',
          value: neededShare > 1 ? '無法回本' : formatNumber(neededOrders, ' 筆'),
          note:
            neededShare > 1 ? '增量比例 100% 也不夠' : `占用券訂單 ${formatPercent(neededShare)}`,
        },
        {
          label: '用券訂單毛利率',
          value: formatPercent(couponMargin),
          note: `平常 ${formatPercent(margin)}`,
        },
      ],
      tables: [
        {
          caption: '同樣使用率和增量比例下，不同折扣的結果',
          headers: ['折扣', '增量毛利', 'ROI', '回本所需增量比例'],
          rows: scan,
        },
      ],
      notes,
    };
  },
  limits: [
    '增量毛利 = 增量訂單 × 用券客單價 × 毛利率 ＋ 原本就會買的訂單 ×（用券客單價 − 平常客單價）× 毛利率。',
    '折扣成本 = 使用張數 × 每張折扣金額。原本就會買的人用券，折扣也算成本。',
    '回本需要的增量訂單假設使用張數不變，只改變其中新增訂單的比例。',
    '沒有計算券的製作與發送成本，也沒有計算之後的回購。',
  ],
};

/* ------------------------------------------------------------------ */
/* promo-stack                                                         */
/* ------------------------------------------------------------------ */

type OfferKind = 'fixed' | 'percent' | 'shipping' | 'points' | 'gift';

const offerKinds: Record<string, OfferKind> = {
  折抵: 'fixed',
  折扣: 'percent',
  免運: 'shipping',
  點數: 'points',
  購物金: 'points',
  贈品: 'gift',
};

interface Offer {
  name: string;
  kind: OfferKind;
  /** Amount in NT$, or ratio for percent offers. */
  value: number;
  threshold: number;
  group: string;
}

const MAX_OFFERS = 8;

const stackFields = [
  { key: 'price', label: '訂單原價', kind: 'money', default: '1500', unit: '元', min: 1 },
  { key: 'cost', label: '商品成本', kind: 'money', default: '800', unit: '元', min: 0 },
  {
    key: 'shipping',
    label: '運費成本',
    kind: 'money',
    default: '80',
    unit: '元',
    min: 0,
    hint: '只有用到免運時才算你的成本，其他時候由客人付。',
  },
  {
    key: 'fee',
    label: '金流與平台手續費',
    kind: 'percent',
    default: '5',
    unit: '%',
    min: 0,
    max: 99,
  },
  {
    key: 'fixed',
    label: '每單其他成本',
    kind: 'money',
    default: '20',
    unit: '元',
    min: 0,
    hint: '包材、人工等。',
  },
  {
    key: 'offers',
    label: '優惠清單',
    kind: 'textarea',
    default:
      '新客折 100, 折抵, 100, 0, 首購\n全館 9 折, 折扣, 10, 0\n滿千折 150, 折抵, 150, 1000, 首購\n滿千免運, 免運, 0, 1000\n購物金, 點數, 200, 0\n滿額贈, 贈品, 150, 1200',
    rows: 7,
    hint: '每行一筆：名稱, 類型, 數值, 門檻, 互斥群組。類型填折抵、折扣（%）、免運、點數或贈品（成本）。同一個互斥群組的優惠不會一起用。',
  },
  {
    key: 'order',
    label: '套用順序',
    kind: 'select',
    default: 'percent-first',
    options: [
      { value: 'percent-first', label: '先打折，再折抵' },
      { value: 'fixed-first', label: '先折抵，再打折' },
    ],
  },
  {
    key: 'combine',
    label: '多個折扣',
    kind: 'select',
    default: 'multiply',
    options: [
      { value: 'multiply', label: '連乘（9 折再 95 折 = 85.5 折）' },
      { value: 'add', label: '相加（10% + 5% = 85 折）' },
    ],
  },
  {
    key: 'thresholdBase',
    label: '門檻計算基準',
    kind: 'select',
    default: 'original',
    options: [
      { value: 'original', label: '訂單原價' },
      { value: 'discounted', label: '折扣後金額' },
    ],
  },
] as const satisfies readonly FieldSpec[];

function parseOffers(text: string): Offer[] {
  const rows = parseRows(text);
  const first = rows[0];
  if (first && !isNumeric(first.cells[2])) rows.shift();
  if (rows.length === 0) throw new InputError('請在「優惠清單」至少填一筆優惠。');
  if (rows.length > MAX_OFFERS)
    throw new InputError(`「優惠清單」最多 ${MAX_OFFERS} 筆，目前有 ${rows.length} 筆。`);
  return rows.map((row: Row) => {
    const name = row.cells[0] || `第 ${row.line} 行`;
    const kind = offerKinds[row.cells[1] ?? ''];
    if (!kind) throw new InputError(`第 ${row.line} 行的類型要填折抵、折扣、免運、點數或贈品。`);
    const raw = cellNumber(row, 2, '數值', {
      min: 0,
      max: kind === 'percent' ? 100 : Infinity,
      optional: kind === 'shipping',
    });
    const threshold = cellNumber(row, 3, '門檻', { min: 0, optional: true });
    return {
      name,
      kind,
      value: kind === 'percent' ? raw / 100 : Number.isNaN(raw) ? 0 : raw,
      threshold: Number.isNaN(threshold) ? 0 : threshold,
      group: row.cells[4] ?? '',
    };
  });
}

interface StackSettings {
  price: number;
  cost: number;
  shipping: number;
  fee: number;
  fixed: number;
  percentFirst: boolean;
  multiply: boolean;
  thresholdOnOriginal: boolean;
}

interface StackOutcome {
  offers: Offer[];
  paid: number;
  profit: number;
  /** Profit = slope × k + intercept when price and cost scale by k. */
  slope: number;
  intercept: number;
}

/** Evaluates one combination; undefined when exclusivity or thresholds rule it out. */
function evaluateStack(combo: Offer[], s: StackSettings): StackOutcome | undefined {
  const groups = combo.map((o) => o.group).filter((g) => g !== '');
  if (new Set(groups).size !== groups.length) return undefined;
  const percents = combo.filter((o) => o.kind === 'percent').map((o) => o.value);
  const rate = s.multiply
    ? 1 - percents.reduce((acc, p) => acc * (1 - p), 1)
    : Math.min(
        1,
        percents.reduce((acc, p) => acc + p, 0),
      );
  const fixedOff = combo.filter((o) => o.kind === 'fixed').reduce((acc, o) => acc + o.value, 0);
  const points = combo.filter((o) => o.kind === 'points').reduce((acc, o) => acc + o.value, 0);
  const gifts = combo.filter((o) => o.kind === 'gift').reduce((acc, o) => acc + o.value, 0);
  const freeShipping = combo.some((o) => o.kind === 'shipping');
  const after = Math.max(
    0,
    s.percentFirst ? s.price * (1 - rate) - fixedOff : (s.price - fixedOff) * (1 - rate),
  );
  const base = s.thresholdOnOriginal ? s.price : after;
  if (combo.some((o) => base < o.threshold)) return undefined;
  const paid = Math.max(0, after - points);
  const extra = s.fixed + (freeShipping ? s.shipping : 0) + gifts;
  const profit = paid * (1 - s.fee) - s.cost - extra;
  const slope = (1 - s.fee) * s.price * (1 - rate) - s.cost;
  const fixedPart = s.percentFirst ? fixedOff : fixedOff * (1 - rate);
  const intercept = (1 - s.fee) * -(fixedPart + points) - extra;
  return { offers: combo, paid, profit, slope, intercept };
}

function allStacks(offers: Offer[], s: StackSettings): StackOutcome[] {
  const outcomes: StackOutcome[] = [];
  for (let mask = 0; mask < 1 << offers.length; mask++) {
    const combo = offers.filter((_, i) => mask & (1 << i));
    const outcome = evaluateStack(combo, s);
    if (outcome) outcomes.push(outcome);
  }
  return outcomes;
}

const comboName = (o: StackOutcome) =>
  o.offers.length ? o.offers.map((x) => x.name).join(' + ') : '不用優惠';

const worstOf = (outcomes: StackOutcome[]) =>
  outcomes.reduce((worst, o) => (o.profit < worst.profit ? o : worst));

export const promoStack: ToolSpec = {
  id: 'promo-stack',
  fields: stackFields,
  compute(values) {
    const settings: StackSettings = {
      price: readNumber(values, stackFields, 'price'),
      cost: readNumber(values, stackFields, 'cost'),
      shipping: readNumber(values, stackFields, 'shipping'),
      fee: readNumber(values, stackFields, 'fee'),
      fixed: readNumber(values, stackFields, 'fixed'),
      percentFirst: readText(values, 'order') !== 'fixed-first',
      multiply: readText(values, 'combine') !== 'add',
      thresholdOnOriginal: readText(values, 'thresholdBase') !== 'discounted',
    };
    const offers = parseOffers(readText(values, 'offers'));
    const outcomes = allStacks(offers, settings);
    const baseline = outcomes.find((o) => o.offers.length === 0)!;
    const worst = worstOf(outcomes);
    const losing = outcomes.filter((o) => o.profit < 0);

    const breakevenPrice =
      worst.slope > 0 ? (settings.price * Math.max(0, -worst.intercept)) / worst.slope : Infinity;

    // Which pair, made mutually exclusive, lifts the worst case the most.
    let fix: { pair: [Offer, Offer]; profit: number } | undefined;
    const inWorst = worst.offers;
    for (let i = 0; i < inWorst.length; i++) {
      for (let j = i + 1; j < inWorst.length; j++) {
        const a = inWorst[i]!;
        const b = inWorst[j]!;
        const rest = outcomes.filter((o) => !(o.offers.includes(a) && o.offers.includes(b)));
        const profit = worstOf(rest).profit;
        if (!fix || profit > fix.profit) fix = { pair: [a, b], profit };
      }
    }

    const notes: string[] = [];
    if (losing.length === 0) notes.push('所有可以疊用的組合都還有利潤。');
    else
      notes.push(`${outcomes.length} 種可以疊用的組合裡，有 ${losing.length} 種會讓這筆訂單虧錢。`);
    if (fix && fix.profit > worst.profit)
      notes.push(
        `把「${fix.pair[0].name}」和「${fix.pair[1].name}」設成不能併用，最壞情況會從 ${formatMoney(worst.profit)} 變成 ${formatMoney(fix.profit)}。`,
      );
    if (worst.profit < 0 && Number.isFinite(breakevenPrice))
      notes.push(`訂單原價到 ${formatMoney(breakevenPrice)} 時，最壞組合才會打平。`);

    const rows = [...outcomes]
      .sort((a, b) => a.profit - b.profit)
      .slice(0, 10)
      .map((o) => [
        comboName(o),
        formatMoney(o.paid),
        formatMoney(o.profit),
        formatPercent(o.paid > 0 ? o.profit / o.paid : o.profit < 0 ? -Infinity : 0),
      ]);
    const tables: ResultTable[] = [
      {
        caption: `利潤最低的 ${rows.length} 種組合`,
        headers: ['優惠組合', '客人實付', '每單利潤', '利潤率'],
        rows,
      },
    ];

    return {
      metrics: [
        {
          label: '最壞組合每單利潤',
          value: formatMoney(worst.profit),
          tone: worst.profit >= 0 ? 'good' : 'bad',
          note: comboName(worst),
        },
        { label: '不用優惠的利潤', value: formatMoney(baseline.profit) },
        {
          label: '會虧錢的組合',
          value: `${losing.length} / ${outcomes.length} 種`,
          tone: losing.length ? 'warn' : 'good',
        },
        {
          label: '最壞組合打平的訂單原價',
          value: Number.isFinite(breakevenPrice) ? formatMoney(breakevenPrice) : '無法打平',
          note: '假設商品成本跟著訂單金額等比增加',
        },
      ],
      tables,
      notes,
    };
  },
  limits: [
    `最多 ${MAX_OFFERS} 筆優惠，列出所有可以同時使用的組合。同一個互斥群組的優惠不會一起出現。`,
    '點數或購物金最後才扣，扣掉的金額由你吸收。免運和贈品不改變客人實付，只增加你的成本。',
    '沒用免運時，運費由客人支付，不算進你的成本。',
    '手續費以客人實付金額計算。',
    '打平訂單原價假設商品成本跟著訂單金額等比增加、門檻條件不變。',
  ],
};

/* ------------------------------------------------------------------ */
/* free-shipping-threshold                                             */
/* ------------------------------------------------------------------ */

const shippingFields = [
  {
    key: 'orders',
    label: '每月訂單數',
    kind: 'integer',
    default: '3000',
    unit: '筆',
    min: 1,
    hint: '全館免運時預期的訂單數，包含會因運費放棄的人。',
  },
  { key: 'margin', label: '毛利率', kind: 'percent', default: '40', unit: '%', min: 1, max: 100 },
  { key: 'shipping', label: '每筆運費成本', kind: 'money', default: '80', unit: '元', min: 0 },
  {
    key: 'topUp',
    label: '湊單意願',
    kind: 'percent',
    default: '50',
    unit: '%',
    min: 0,
    max: 100,
    hint: '差一點就到門檻的客人會湊單的比例；差得越多越低。',
  },
  {
    key: 'abandon',
    label: '自付運費的棄單率',
    kind: 'percent',
    default: '25',
    unit: '%',
    min: 0,
    max: 100,
    hint: '運費約占訂單一成時，客人看到要付運費而放棄的比例。',
  },
  {
    key: 'buckets',
    label: '客單價分布',
    kind: 'textarea',
    default: '0, 600, 30\n600, 1000, 35\n1000, 1500, 25\n1500, 3000, 10',
    rows: 5,
    hint: '每行一段：下限, 上限, 占比（%）。占比合計要是 100。',
  },
] as const satisfies readonly FieldSpec[];

interface Bucket {
  low: number;
  high: number;
  share: number;
  value: number;
}

function parseBuckets(text: string): Bucket[] {
  const rows = parseRows(text);
  const first = rows[0];
  if (first && !isNumeric(first.cells[0])) rows.shift();
  if (rows.length === 0) throw new InputError('請在「客單價分布」至少填一段。');
  if (rows.length > 10) throw new InputError('「客單價分布」最多 10 段。');
  const buckets = rows.map((row) => {
    const low = cellNumber(row, 0, '下限', { min: 0 });
    const high = cellNumber(row, 1, '上限', { min: 0 });
    const share = cellNumber(row, 2, '占比', { min: 0, max: 100 });
    if (high <= low) throw new InputError(`第 ${row.line} 行的上限要大於下限。`);
    return { low, high, share: share / 100, value: (low + high) / 2 };
  });
  const total = buckets.reduce((acc, b) => acc + b.share, 0);
  if (Math.abs(total - 1) > 0.005)
    throw new InputError(`「客單價分布」的占比合計是 ${formatNumber(total * 100)}%，要是 100%。`);
  return buckets;
}

interface ThresholdOutcome {
  /** undefined: never free; 0: always free. */
  threshold: number | undefined;
  net: number;
  freeOrders: number;
  toppedUp: number;
  lost: number;
}

export const freeShippingThreshold: ToolSpec = {
  id: 'free-shipping-threshold',
  fields: shippingFields,
  compute(values) {
    const orders = readNumber(values, shippingFields, 'orders');
    const margin = readNumber(values, shippingFields, 'margin');
    const shipping = readNumber(values, shippingFields, 'shipping');
    const topUp = readNumber(values, shippingFields, 'topUp');
    const abandon = readNumber(values, shippingFields, 'abandon');
    const buckets = parseBuckets(readText(values, 'buckets'));

    const abandonRate = (value: number) =>
      Math.min(1, abandon * Math.min(2.5, Math.max(0.5, shipping / value / 0.1)));
    const topUpRate = (value: number, threshold: number) => {
      const gap = threshold - value;
      return gap < value ? topUp * (1 - gap / value) : 0;
    };

    const simulate = (threshold: number | undefined): ThresholdOutcome => {
      let gross = 0;
      let shippingPaid = 0;
      let freeOrders = 0;
      let toppedUp = 0;
      let lost = 0;
      for (const b of buckets) {
        const n = orders * b.share;
        if (threshold !== undefined && b.value >= threshold) {
          gross += n * b.value * margin;
          shippingPaid += n * shipping;
          freeOrders += n;
          continue;
        }
        const up = threshold === undefined ? 0 : n * topUpRate(b.value, threshold);
        gross += up * (threshold ?? 0) * margin;
        shippingPaid += up * shipping;
        freeOrders += up;
        toppedUp += up;
        const rest = n - up;
        const dropped = rest * abandonRate(b.value);
        lost += dropped;
        gross += (rest - dropped) * b.value * margin;
      }
      return { threshold, net: gross - shippingPaid, freeOrders, toppedUp, lost };
    };

    const candidates = [
      ...new Set(buckets.flatMap((b) => [b.low, b.high]).filter((v) => v > 0)),
    ].sort((a, b) => a - b);
    const none = simulate(undefined);
    const all = simulate(0);
    const options = [all, ...candidates.map(simulate), none];
    // Ties go to the simpler choice: no free shipping first, then free for all.
    const best = [none, ...options].reduce((a, b) => (b.net > a.net ? b : a));
    const label = (o: ThresholdOutcome) =>
      o.threshold === undefined
        ? '不給免運'
        : o.threshold === 0
          ? '全館免運'
          : `滿 ${formatMoney(o.threshold)} 免運`;

    const aov = buckets.reduce((acc, b) => acc + b.value * b.share, 0);
    const breakeven = shipping / (aov * margin);

    const gaps =
      best.threshold && best.threshold > 0
        ? buckets
            .filter((b) => b.value < best.threshold! && topUpRate(b.value, best.threshold!) > 0)
            .map((b) => best.threshold! - b.value)
        : [];

    const notes: string[] = [];
    notes.push(
      `平均客單價 ${formatMoney(aov)}，運費占單筆毛利 ${formatPercent(breakeven)}；自付運費的棄單率高於這個比例時，給免運比較划算。`,
    );
    if (gaps.length)
      notes.push(
        `差額落在 ${formatMoney(Math.min(...gaps))}～${formatMoney(Math.max(...gaps))}，可以準備這個價位的加購品幫客人湊單。`,
      );
    if (best.threshold === undefined) notes.push('在這組假設下，不給免運的淨毛利最高。');

    return {
      metrics: [
        { label: '淨毛利最高的做法', value: label(best), tone: 'good' },
        {
          label: '這個做法的每月淨毛利',
          value: formatMoney(best.net),
          note: '毛利扣掉你負擔的運費',
        },
        { label: '全館免運', value: formatMoney(all.net) },
        { label: '不給免運', value: formatMoney(none.net) },
        { label: '打平棄單率', value: formatPercent(breakeven), note: '運費 ÷ 平均單筆毛利' },
      ],
      tables: [
        {
          caption: '各免運門檻的每月結果',
          headers: ['做法', '免運訂單', '湊單訂單', '棄單', '每月淨毛利'],
          rows: options.map((o) => [
            label(o),
            formatNumber(Math.round(o.freeOrders), ' 筆'),
            formatNumber(Math.round(o.toppedUp), ' 筆'),
            formatNumber(Math.round(o.lost), ' 筆'),
            formatMoney(o.net),
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '每段客單價用上下限的中點代表。候選門檻是各段的上下限，另外比較全館免運和不給免運。',
    '湊單意願隨差額線性下降：差額是 0 時等於你填的比例，差額等於原訂單金額時降到 0。湊單後的訂單金額等於門檻。',
    '棄單率依運費占訂單金額的比例縮放：占一成時照填，最低 0.5 倍、最高 2.5 倍。',
    '不免運的訂單運費由客人支付，不算你的成本。沒有計算免運帶來的新客或回購。',
  ],
};

/* ------------------------------------------------------------------ */
/* points-cost                                                         */
/* ------------------------------------------------------------------ */

const pointsFields = [
  { key: 'revenue', label: '年營收', kind: 'money', default: '12000000', unit: '元', min: 1 },
  {
    key: 'memberShare',
    label: '會員消費占營收',
    kind: 'percent',
    default: '70',
    unit: '%',
    min: 0,
    max: 100,
  },
  {
    key: 'spendPerPoint',
    label: '每消費多少元得 1 點',
    kind: 'number',
    default: '100',
    unit: '元',
    min: 0.01,
  },
  {
    key: 'pointValue',
    label: '1 點折抵',
    kind: 'number',
    default: '1',
    unit: '元',
    min: 0,
  },
  {
    key: 'redemption',
    label: '兌換率',
    kind: 'percent',
    default: '60',
    unit: '%',
    min: 0,
    max: 100,
    hint: '發出的點數最後會被用掉的比例。',
  },
  { key: 'margin', label: '毛利率', kind: 'percent', default: '45', unit: '%', min: 1, max: 100 },
  {
    key: 'mode',
    label: '點數用途',
    kind: 'select',
    default: 'cash',
    options: [
      { value: 'cash', label: '折抵消費金額' },
      { value: 'goods', label: '兌換自家商品' },
    ],
  },
] as const satisfies readonly FieldSpec[];

interface PointsPlan {
  rebate: number;
  effective: number;
  liability: number;
  cost: number;
  liftNeeded: number;
}

export const pointsCost: ToolSpec = {
  id: 'points-cost',
  fields: pointsFields,
  compute(values) {
    const revenue = readNumber(values, pointsFields, 'revenue');
    const memberShare = readNumber(values, pointsFields, 'memberShare');
    const spendPerPoint = readNumber(values, pointsFields, 'spendPerPoint');
    const pointValue = readNumber(values, pointsFields, 'pointValue');
    const redemption = readNumber(values, pointsFields, 'redemption');
    const margin = readNumber(values, pointsFields, 'margin');
    const goods = readText(values, 'mode') === 'goods';

    const memberRevenue = revenue * memberShare;
    const points = memberRevenue / spendPerPoint;
    const plan = (rebate: number): PointsPlan => {
      const liability = memberRevenue * rebate * redemption;
      const cost = goods ? liability * (1 - margin) : liability;
      const effective = rebate * redemption;
      const room = margin - cost / memberRevenue;
      return {
        rebate,
        effective,
        liability,
        cost,
        liftNeeded: memberRevenue > 0 && room > 0 ? cost / room : Number.NaN,
      };
    };
    const rebate = pointValue / spendPerPoint;
    const current = plan(rebate);
    const grossProfit = revenue * margin;

    const notes: string[] = [];
    if (rebate >= margin)
      notes.push(
        `回饋比例 ${formatPercent(rebate, 2)} 已經達到毛利率，點數全部兌換時會員訂單沒有毛利。`,
      );
    else if (current.cost > 0)
      notes.push(
        `點數每年吃掉 ${formatPercent(current.cost / grossProfit, 2)} 的毛利，營收要多 ${formatMoney(current.liftNeeded)} 才能補回來。`,
      );
    if (redemption < 1 && current.liability > 0)
      notes.push(
        `兌換率如果升到 100%，等效折扣率會變成 ${formatPercent(rebate, 2)}，點數負債會變成 ${formatMoney(memberRevenue * rebate)}。`,
      );

    const row = (name: string, p: PointsPlan) => [
      name,
      formatPercent(p.rebate, 2),
      formatPercent(p.effective, 2),
      formatMoney(p.liability),
      formatMoney(p.cost),
      Number.isFinite(p.liftNeeded) ? formatMoney(p.liftNeeded) : '無法補回',
    ];

    return {
      metrics: [
        {
          label: '等效折扣率',
          value: formatPercent(current.effective, 2),
          note: '回饋比例 × 兌換率',
        },
        { label: '每年發出點數', value: formatNumber(Math.round(points), ' 點') },
        {
          label: '預估點數負債',
          value: formatMoney(current.liability),
          note: '發出點數 × 兌換率 × 每點價值',
        },
        {
          label: '兌換成本',
          value: formatMoney(current.cost),
          note: goods ? '以商品成本計算' : '等於折抵金額',
        },
        {
          label: '占毛利',
          value: formatPercent(grossProfit > 0 ? current.cost / grossProfit : 0, 2),
          ...(rebate >= margin ? { tone: 'bad' as const } : {}),
        },
      ],
      tables: [
        {
          caption: '三種回饋方案比較',
          headers: ['方案', '回饋比例', '等效折扣率', '點數負債', '兌換成本', '要多做的營收'],
          rows: [
            row('回饋減半', plan(rebate / 2)),
            row('目前設定', current),
            row('回饋加倍', plan(rebate * 2)),
          ],
        },
      ],
      notes,
    };
  },
  limits: [
    '回饋比例 = 1 點折抵金額 ÷ 每消費多少元得 1 點。點數只發給會員消費的部分。',
    '點數負債用預估兌換率估算，會計上怎麼認列請和會計師確認。',
    '兌換自家商品時，兌換成本用商品成本（面額 ×（1 − 毛利率））計算。',
    '要多做的營收 = 兌換成本 ÷（毛利率 − 兌換成本占會員營收的比例），沒有考慮點數帶來的回購。',
  ],
};

/* ------------------------------------------------------------------ */
/* line-oa-cost                                                        */
/* ------------------------------------------------------------------ */

interface LinePlan {
  name: string;
  fee: number;
  included: number;
  /** Add-on allowed (only the high-usage plan). */
  addOn: boolean;
}

/** LINE official account plans in Taiwan from 2026-11-01, excluding tax. */
const linePlans: readonly LinePlan[] = [
  { name: '輕用量', fee: 0, included: 200, addOn: false },
  { name: '中用量', fee: 1000, included: 3000, addOn: false },
  { name: '高用量', fee: 1400, included: 6000, addOn: true },
];

/** Tiered add-on price: first 50,000 extra messages NT$0.2, the rest NT$0.15. */
function addOnCost(extra: number): number {
  const first = Math.min(extra, 50_000);
  return first * 0.2 + Math.max(0, extra - 50_000) * 0.15;
}

function planCost(plan: LinePlan, messages: number): number | undefined {
  if (messages <= plan.included) return plan.fee;
  if (!plan.addOn) return undefined;
  return plan.fee + addOnCost(messages - plan.included);
}

function cheapest(messages: number): { plan: LinePlan; cost: number } {
  let best: { plan: LinePlan; cost: number } | undefined;
  for (const plan of linePlans) {
    const cost = planCost(plan, messages);
    if (cost !== undefined && (!best || cost < best.cost)) best = { plan, cost };
  }
  return best!;
}

const lineFields = [
  { key: 'friends', label: '有效好友數', kind: 'integer', default: '8000', unit: '人', min: 0 },
  {
    key: 'sends',
    label: '每月群發次數',
    kind: 'integer',
    default: '4',
    unit: '次',
    min: 0,
    max: 100,
  },
  {
    key: 'segment',
    label: '目標族群占好友',
    kind: 'percent',
    default: '40',
    unit: '%',
    min: 1,
    max: 100,
    hint: '分眾發送時只發給這群人。',
  },
  {
    key: 'ctr',
    label: '點擊率',
    kind: 'percent',
    default: '3',
    unit: '%',
    min: 0,
    max: 100,
    step: 0.1,
  },
  {
    key: 'cvr',
    label: '點擊後轉換率',
    kind: 'percent',
    default: '2',
    unit: '%',
    min: 0,
    max: 100,
    step: 0.1,
  },
  {
    key: 'offTarget',
    label: '非目標族群轉換率',
    kind: 'percent',
    default: '30',
    unit: '%',
    min: 0,
    max: 100,
    hint: '相對目標族群的比例，只有對方三成填 30。',
  },
  { key: 'aov', label: '客單價', kind: 'money', default: '1200', unit: '元', min: 0 },
  { key: 'margin', label: '毛利率', kind: 'percent', default: '40', unit: '%', min: 1, max: 100 },
  {
    key: 'targetOrders',
    label: '目標每月成交數',
    kind: 'integer',
    default: '20',
    unit: '筆',
    min: 0,
    hint: '用來反推只發給目標族群時要發幾則。',
  },
] as const satisfies readonly FieldSpec[];

interface PushOutcome {
  messages: number;
  plan: string;
  cost: number;
  orders: number;
  revenue: number;
  net: number;
}

export const lineOaCost: ToolSpec = {
  id: 'line-oa-cost',
  fields: lineFields,
  compute(values) {
    const friends = readNumber(values, lineFields, 'friends');
    const sends = readNumber(values, lineFields, 'sends');
    const segment = readNumber(values, lineFields, 'segment');
    const ctr = readNumber(values, lineFields, 'ctr');
    const cvr = readNumber(values, lineFields, 'cvr');
    const offTarget = readNumber(values, lineFields, 'offTarget');
    const aov = readNumber(values, lineFields, 'aov');
    const margin = readNumber(values, lineFields, 'margin');
    const targetOrders = readNumber(values, lineFields, 'targetOrders');

    const outcome = (targetMessages: number, otherMessages: number): PushOutcome => {
      const messages = targetMessages + otherMessages;
      const { plan, cost } = cheapest(messages);
      const orders = targetMessages * ctr * cvr + otherMessages * ctr * cvr * offTarget;
      const revenue = orders * aov;
      return { messages, plan: plan.name, cost, orders, revenue, net: revenue * margin - cost };
    };
    const targetMessages = friends * segment * sends;
    const full = outcome(targetMessages, friends * sends - targetMessages);
    const segmented = outcome(targetMessages, 0);
    const roas = (o: PushOutcome) => (o.cost > 0 ? o.revenue / o.cost : Number.NaN);
    const breakevenRoas = 1 / margin;

    const perOrder = ctr * cvr;
    const neededMessages = perOrder > 0 ? Math.ceil(targetOrders / perOrder - 1e-9) : Infinity;
    const needed = Number.isFinite(neededMessages) ? cheapest(neededMessages) : undefined;

    const notes: string[] = [];
    const better = segmented.net > full.net ? '分眾發送' : '全部發送';
    if (segmented.net !== full.net)
      notes.push(`${better}每月淨利多 ${formatMoney(Math.abs(segmented.net - full.net))}。`);
    const fullRoas = roas(full);
    if (Number.isFinite(fullRoas))
      notes.push(
        fullRoas >= breakevenRoas
          ? `全部發送的 ROAS ${formatTimes(fullRoas)}，高於損益兩平的 ${formatTimes(breakevenRoas)}。`
          : `全部發送的 ROAS ${formatTimes(fullRoas)}，低於損益兩平的 ${formatTimes(breakevenRoas)}，推播費用沒有賺回來。`,
      );
    if (full.messages > 200 && full.plan === '高用量' && full.cost > 1400)
      notes.push(
        `每月 ${formatNumber(full.messages)} 則超過高用量內含的 6,000 則，加購 ${formatNumber(full.messages - 6000)} 則。`,
      );

    const compareRow = (name: string, o: PushOutcome) => [
      name,
      formatNumber(o.messages, ' 則'),
      `${o.plan} ${formatMoney(o.cost)}`,
      formatNumber(o.orders, ' 筆'),
      formatMoney(o.revenue),
      formatMoney(o.net),
      Number.isFinite(roas(o)) ? formatTimes(roas(o)) : '—',
    ];

    return {
      metrics: [
        {
          label: '每月推播費用',
          value: formatMoney(full.cost),
          note: `${full.plan}方案，未稅`,
        },
        {
          label: '每月訊息則數',
          value: formatNumber(full.messages, ' 則'),
          note: '好友數 × 群發次數',
        },
        {
          label: '全部發送淨利',
          value: formatMoney(full.net),
          tone: full.net >= 0 ? 'good' : 'bad',
          note: '毛利扣掉推播費用',
        },
        {
          label: '分眾發送淨利',
          value: formatMoney(segmented.net),
          tone: segmented.net >= 0 ? 'good' : 'bad',
          note: `${segmented.plan}方案 ${formatMoney(segmented.cost)}`,
        },
        {
          label: `達到 ${formatNumber(targetOrders)} 筆成交要發`,
          value: needed ? formatNumber(neededMessages, ' 則') : '—',
          note: needed
            ? `費用 ${formatMoney(needed.cost)}，每筆 ${targetOrders > 0 ? formatMoney(needed.cost / targetOrders) : '—'}`
            : '點擊率或轉換率是 0',
        },
      ],
      tables: [
        {
          caption: '全部發送和分眾發送比較',
          headers: ['做法', '則數', '方案與費用', '成交', '營收', '淨利', 'ROAS'],
          rows: [compareRow('全部發送', full), compareRow('分眾發送', segmented)],
        },
        {
          caption: `每月 ${formatNumber(full.messages)} 則在各方案的費用`,
          headers: ['方案', '月費', '內含則數', '加購費', '合計'],
          rows: linePlans.map((plan) => {
            const cost = planCost(plan, full.messages);
            return [
              plan.name,
              formatMoney(plan.fee),
              formatNumber(plan.included, ' 則'),
              cost === undefined ? '不能加購' : formatMoney(cost - plan.fee),
              cost === undefined ? '超過上限' : formatMoney(cost),
            ];
          }),
        },
      ],
      notes,
    };
  },
  limits: [
    '使用 2026 年 11 月 1 日起的台灣計價，金額未稅：輕用量 0 元含 200 則、中用量 1,000 元含 3,000 則，兩者不能加購；高用量 1,400 元含 6,000 則，加購第 1～50,000 則每則 0.2 元、第 50,001 則起每則 0.15 元。',
    '訊息則數 = 目標好友數 × 群發次數。一對一聊天、加入好友的歡迎訊息、自動回應和 Reply API 不計費。',
    '成交數 = 則數 × 點擊率 × 轉換率；非目標族群的轉換率依你填的比例打折。',
    'LINE 計費以日本時間計算，台灣時間 23:00 之後發送會算到隔天。',
  ],
  sources: [
    {
      label: 'LINE Biz-Solutions：2026 年 LINE 官方帳號方案價格調整',
      url: 'https://tw.linebiz.com/column/LINEOA-2026-Price-Plan/',
      checked: CHECKED,
    },
    {
      label: 'LINE Biz-Solutions：LINE 官方帳號（訊息數計算）',
      url: 'https://tw.linebiz.com/service/account-solutions/line-official-account/',
      checked: CHECKED,
    },
  ],
};

export const tools: readonly ToolSpec[] = [
  couponRoi,
  promoStack,
  freeShippingThreshold,
  pointsCost,
  lineOaCost,
];
