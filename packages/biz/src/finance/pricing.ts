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
import { CHECKED, cellNumber, isNumeric, parseRows } from './shared';

const shopeeTerms = {
  label: '蝦皮服務條款第 19 條（成交手續費、金流與系統處理費）',
  url: 'https://help.shopee.tw/portal/4/article/77267',
  checked: CHECKED,
};
const ecpayFees = {
  label: '綠界科技服務費率表',
  url: 'https://www.ecpay.com.tw/Business/payment_fees',
  checked: CHECKED,
};
const shopifyPricing = {
  label: 'Shopify 方案價格（第三方金流交易費）',
  url: 'https://www.shopify.com/pricing',
  checked: CHECKED,
};

/** Rate as percent without a trailing .0, e.g. 0.06 → "6%", 0.025 → "2.5%". */
const pct = (ratio: number) =>
  formatPercent(ratio, Number.isInteger(Math.round(ratio * 1000) / 10) ? 0 : 1);

// ─── 蝦皮手續費試算 ───────────────────────────────────────────────

/** Shopee caps the commission base at NT$35,000 per item. */
const SHOPEE_COMMISSION_CAP = 35_000;

const shopeeFields = [
  { key: 'price', label: '售價', kind: 'money', default: '590', unit: '元', min: 0 },
  {
    key: 'shipping',
    label: '買家付的運費',
    kind: 'money',
    default: '0',
    unit: '元',
    min: 0,
    hint: '金流與系統處理費連運費一起算。',
  },
  { key: 'cost', label: '商品成本', kind: 'money', default: '250', unit: '元', min: 0 },
  {
    key: 'other',
    label: '其他每單成本',
    kind: 'money',
    default: '15',
    unit: '元',
    min: 0,
    hint: '包材、贈品等。',
  },
  {
    key: 'commission',
    label: '成交手續費',
    kind: 'percent',
    default: '6',
    unit: '%',
    min: 0,
    max: 100,
    step: 0.1,
    hint: '依商品分類不同，請照賣家中心的分類費率填寫；6% 是範例。',
  },
  {
    key: 'payment',
    label: '金流與系統處理費',
    kind: 'percent',
    default: '2.5',
    unit: '%',
    min: 0,
    max: 100,
    step: 0.1,
  },
  {
    key: 'program',
    label: '免運或蝦幣回饋方案費',
    kind: 'percent',
    default: '6.5',
    unit: '%',
    min: 0,
    max: 100,
    step: 0.1,
    hint: '沒加入填 0；6.5% 是範例。',
  },
  {
    key: 'promo',
    label: '促銷檔期加收',
    kind: 'percent',
    default: '0',
    unit: '%',
    min: 0,
    max: 100,
    step: 0.1,
    hint: '只在促銷檔期加收，非檔期填 0。',
  },
  {
    key: 'target',
    label: '目標利潤率',
    kind: 'percent',
    default: '20',
    unit: '%',
    min: 0,
    max: 99,
  },
] as const satisfies readonly FieldSpec[];

export const shopeeFee: ToolSpec = {
  id: 'shopee-fee',
  fields: shopeeFields,
  compute(values) {
    const n = (key: (typeof shopeeFields)[number]['key']) => readNumber(values, shopeeFields, key);
    const price = n('price');
    const shipping = n('shipping');
    const cost = n('cost');
    const other = n('other');
    const commission = n('commission');
    const payment = n('payment');
    const program = n('program');
    const promo = n('promo');
    const target = n('target');
    if (price === 0) throw new InputError('「售價」要大於 0。');
    const rate = commission + program + promo;
    if (rate + payment >= 1) throw new InputError('各項費率加起來不能達到 100%。');

    // Shopee rounds each fee to the dollar.
    const commissionBase = Math.min(price, SHOPEE_COMMISSION_CAP);
    const commissionFee = Math.round(commissionBase * commission);
    const paymentFee = Math.round((price + shipping) * payment);
    const programFee = Math.round(price * program);
    const promoFee = Math.round(commissionBase * promo);
    const totalFee = commissionFee + paymentFee + programFee + promoFee;
    const net = price - totalFee;
    const profit = net - cost - other;
    const margin = profit / price;

    const denominator = 1 - rate - payment - target;
    const targetPrice = denominator > 0 ? (cost + other + payment * shipping) / denominator : NaN;

    const notes: string[] = [];
    if (profit < 0) notes.push(`這個售價每單虧 ${formatMoney(-profit)}，要調高售價或降低成本。`);
    else if (margin < target)
      notes.push(
        `利潤率 ${formatPercent(margin)} 低於目標 ${pct(target)}，售價要調到 ${formatMoney(targetPrice)} 以上。`,
      );
    else notes.push(`利潤率 ${formatPercent(margin)}，已達到目標 ${pct(target)}。`);
    if (programFee > 0)
      notes.push(
        `沒加入免運或蝦幣回饋方案的話，每單多實拿 ${formatMoney(programFee)}；加入後要多賣才划算。`,
      );
    if (price > SHOPEE_COMMISSION_CAP)
      notes.push(`售價超過 ${formatMoney(SHOPEE_COMMISSION_CAP)}，成交手續費只算到上限。`);

    return {
      metrics: [
        { label: '實拿金額', value: formatMoney(net), note: '售價扣掉各項手續費' },
        { label: '每單利潤', value: formatMoney(profit), tone: profit >= 0 ? 'good' : 'bad' },
        { label: '利潤率', value: formatPercent(margin), tone: margin >= target ? 'good' : 'warn' },
        {
          label: '手續費合計',
          value: formatMoney(totalFee),
          note: `占售價 ${formatPercent(totalFee / price)}`,
        },
        {
          label: `利潤率 ${pct(target)} 的售價`,
          value: Number.isFinite(targetPrice) ? formatMoney(targetPrice) : '無法達到',
          ...(Number.isFinite(targetPrice) ? {} : { note: '費率加目標利潤率已達 100%' }),
        },
      ],
      tables: [
        {
          caption: '手續費明細',
          headers: ['項目', '費率', '計算基礎', '金額'],
          rows: [
            [
              '成交手續費',
              pct(commission),
              formatMoney(commissionBase),
              formatMoney(commissionFee),
            ],
            [
              '金流與系統處理費',
              pct(payment),
              formatMoney(price + shipping),
              formatMoney(paymentFee),
            ],
            ['免運或蝦幣回饋方案', pct(program), formatMoney(price), formatMoney(programFee)],
            ['促銷檔期加收', pct(promo), formatMoney(commissionBase), formatMoney(promoFee)],
            ['合計', formatPercent(totalFee / price), '', formatMoney(totalFee)],
          ],
        },
      ],
      notes,
    };
  },
  limits: [
    '成交手續費以商品售價計算，不含運費，每件最多算到 NT$35,000；金流與系統處理費以售價加買家付的運費計算。',
    '每項費用各自四捨五入到元。蝦皮提供的折扣（優惠券、蝦幣折抵）會列入金流費基礎，這裡沒有算進去。',
    '成交手續費依分類而定，免運、蝦幣回饋和促銷檔期的費率會調整，請照賣家中心的最新公告修改。',
    '建議售價是讓利潤率達標的最低售價，沒有考慮手續費上限和四捨五入。',
  ],
  sources: [shopeeTerms],
};

// ─── 多平台實拿比較 ───────────────────────────────────────────────

const platformFields = [
  { key: 'price', label: '售價', kind: 'money', default: '1000', unit: '元', min: 0 },
  { key: 'cost', label: '商品成本', kind: 'money', default: '400', unit: '元', min: 0 },
  { key: 'packaging', label: '每單包材', kind: 'money', default: '15', unit: '元', min: 0 },
  {
    key: 'platforms',
    label: '平台費用',
    kind: 'textarea',
    rows: 6,
    default: [
      '# 平台, 費率合計 %, 每單固定費, 另訂售價（選填）',
      '蝦皮（成交 6% + 金流 2.5% + 免運 6.5%）, 15, 0',
      '酷澎（範例費率）, 14.5, 0',
      '官網（Shopify Basic + 綠界信用卡）, 4.89, 1',
    ].join('\n'),
    hint: '一行一個平台：名稱、費率合計 %、每單固定費、另訂售價。名稱裡不要有逗號。',
  },
] as const satisfies readonly FieldSpec[];

interface PlatformRow {
  name: string;
  rate: number;
  fixed: number;
  price: number;
}

export const platformCompare: ToolSpec = {
  id: 'platform-compare',
  fields: platformFields,
  compute(values) {
    const basePrice = readNumber(values, platformFields, 'price');
    const cost = readNumber(values, platformFields, 'cost');
    const packaging = readNumber(values, platformFields, 'packaging');
    const rows = parseRows(readText(values, 'platforms')).filter(
      (row, index) => !(index === 0 && !isNumeric(row.cells[1])),
    );
    if (rows.length === 0) throw new InputError('「平台費用」至少要填一個平台。');
    const platforms: PlatformRow[] = rows.map((row) => {
      const name = row.cells[0] || `第 ${row.line} 行`;
      const ratePercent = cellNumber(row, 1, '費率合計', { min: 0, max: 100 });
      if (ratePercent >= 100) throw new InputError(`第 ${row.line} 行的「費率合計」要低於 100%。`);
      const fixed = row.cells[2] ? cellNumber(row, 2, '每單固定費', { min: 0 }) : 0;
      const own = row.cells[3] ? cellNumber(row, 3, '另訂售價', { min: 0 }) : NaN;
      return {
        name,
        rate: ratePercent / 100,
        fixed,
        price: Number.isFinite(own) ? own : basePrice,
      };
    });
    if (platforms.some((p) => p.price === 0)) throw new InputError('「售價」要大於 0。');

    const results = platforms
      .map((p) => {
        const fees = p.price * p.rate + p.fixed;
        const net = p.price - fees;
        const profit = net - cost - packaging;
        const floor = (cost + packaging + p.fixed) / (1 - p.rate);
        return { ...p, fees, net, profit, margin: profit / p.price, floor };
      })
      .sort((a, b) => b.profit - a.profit);
    const best = results[0]!;
    const worst = results[results.length - 1]!;
    const matchPrice = (p: (typeof results)[number]) =>
      (best.profit + cost + packaging + p.fixed) / (1 - p.rate);

    const notes: string[] = [];
    if (results.length > 1)
      notes.push(
        `${best.name}每單比${worst.name}多賺 ${formatMoney(best.profit - worst.profit)}。`,
      );
    for (const r of results.filter((x) => x.profit < 0))
      notes.push(
        `${r.name}每單虧 ${formatMoney(-r.profit)}，售價至少要 ${formatMoney(r.floor)} 才不賠。`,
      );

    return {
      metrics: [
        {
          label: '最高每單利潤',
          value: formatMoney(best.profit),
          tone: best.profit >= 0 ? 'good' : 'bad',
          note: best.name,
        },
        { label: '最高利潤率', value: formatPercent(best.margin) },
        {
          label: '最高與最低差距',
          value: formatMoney(best.profit - worst.profit),
          ...(results.length > 1 ? { note: `最低：${worst.name}` } : {}),
        },
        { label: '比較平台數', value: `${results.length} 個` },
      ],
      tables: [
        {
          caption: '各平台每單實拿（依利潤排序）',
          headers: [
            '平台',
            '售價',
            '費用',
            '實拿',
            '每單利潤',
            '利潤率',
            '不賠售價',
            '利潤追平最高要賣',
          ],
          rows: results.map((r) => [
            r.name,
            formatMoney(r.price),
            formatMoney(r.fees),
            formatMoney(r.net),
            formatMoney(r.profit),
            formatPercent(r.margin),
            formatMoney(r.floor),
            r === best ? '—' : formatMoney(matchPrice(r)),
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '費率合計以售價計算，請把成交手續費、金流費和活動方案費加總後填寫。運費列入抽成基礎的平台，請把運費部分換算進費率。',
    '預設的蝦皮成交手續費和免運方案費率是範例；金流與系統處理費 2.5% 來自蝦皮服務條款。',
    '酷澎沒有公開的官方費率表，預設 14.5% 是範例，請照你的合約修改。momo、PChome 等平台也請自行填入合約費率。',
    '官網列的是 Shopify Basic 第三方金流交易費 2%，加上綠界國內信用卡 2.75%（未稅，含 5% 營業稅約 2.89%）和每筆 1 元訂單處理費；綠界每筆最低 5 元沒有算進去。',
    '「利潤追平最高要賣」是讓該平台每單利潤和最高者相同的售價。',
  ],
  sources: [shopeeTerms, ecpayFees, shopifyPricing],
};

// ─── 成本反推售價 ─────────────────────────────────────────────────

const endingOptions = [
  { value: 'none', label: '不調整' },
  { value: '9', label: '個位數 9（例如 579）' },
  { value: '0', label: '整十（例如 580）' },
  { value: '90', label: '十位數 9（例如 590）' },
  { value: '99', label: '末兩位 99（例如 599）' },
] as const;

const targetFields = [
  { key: 'cost', label: '商品成本', kind: 'money', default: '300', unit: '元', min: 0 },
  {
    key: 'other',
    label: '每單其他成本',
    kind: 'money',
    default: '60',
    unit: '元',
    min: 0,
    hint: '運費、包材、贈品等。',
  },
  {
    key: 'fee',
    label: '平台與金流費率',
    kind: 'percent',
    default: '12',
    unit: '%',
    min: 0,
    max: 100,
    step: 0.1,
    hint: '以售價計算的抽成加金流手續費。',
  },
  {
    key: 'target',
    label: '目標利潤率',
    kind: 'percent',
    default: '25',
    unit: '%',
    min: 0,
    max: 99,
  },
  { key: 'ending', label: '尾數', kind: 'select', default: '9', options: endingOptions },
  {
    key: 'competitor',
    label: '競品售價',
    kind: 'money',
    default: '799',
    unit: '元',
    min: 0,
    hint: '不比較填 0。',
  },
] as const satisfies readonly FieldSpec[];

/** Smallest price at or above `raw` with the chosen ending. */
export function applyEnding(raw: number, ending: string): number {
  switch (ending) {
    case '9':
      return Math.ceil((raw + 1) / 10) * 10 - 1;
    case '0':
      return Math.ceil(raw / 10) * 10;
    case '90':
      return Math.ceil((raw + 10) / 100) * 100 - 10;
    case '99':
      return Math.ceil((raw + 1) / 100) * 100 - 1;
    default:
      return Math.ceil(raw);
  }
}

export const targetPrice: ToolSpec = {
  id: 'target-price',
  fields: targetFields,
  compute(values) {
    const cost = readNumber(values, targetFields, 'cost');
    const other = readNumber(values, targetFields, 'other');
    const fee = readNumber(values, targetFields, 'fee');
    const target = readNumber(values, targetFields, 'target');
    const competitor = readNumber(values, targetFields, 'competitor');
    const ending = readText(values, 'ending');
    if (fee + target >= 1) throw new InputError('「平台與金流費率」加「目標利潤率」要低於 100%。');
    const fixed = cost + other;
    if (fixed === 0) throw new InputError('「商品成本」和「每單其他成本」至少要有一項大於 0。');
    const raw = fixed / (1 - fee - target);
    const price = applyEnding(raw, ending);
    const profitAt = (p: number) => p * (1 - fee) - fixed;
    const profit = profitAt(price);
    const breakeven = fixed / (1 - fee);
    const maxDiscount = Math.max(0, 1 - breakeven / price);

    const metrics = [
      {
        label: '建議售價',
        value: formatMoney(price),
        note: `公式算出 ${formatMoney(raw)}，再調整尾數`,
      },
      { label: '每單利潤', value: formatMoney(profit), tone: 'good' as const },
      { label: '利潤率', value: formatPercent(profit / price) },
      { label: '損益兩平售價', value: formatMoney(breakeven) },
      { label: '最多可以打', value: `${formatPercent(maxDiscount, 0)} off`, note: '超過就會虧錢' },
    ];
    const notes: string[] = [];
    if (competitor > 0) {
      const gap = price / competitor - 1;
      metrics.push({
        label: '和競品價差',
        value: `${gap >= 0 ? '+' : '-'}${formatMoney(Math.abs(price - competitor))}`,
        note: `${gap >= 0 ? '高' : '低'} ${formatPercent(Math.abs(gap))}`,
      });
      if (gap > 0.1)
        notes.push(
          `建議售價比競品高 ${formatPercent(gap)}，商品要有明顯的差異才賣得動；否則要降低成本或目標利潤率。`,
        );
      else if (gap < -0.1)
        notes.push(
          `建議售價比競品低 ${formatPercent(-gap)}，還有漲價空間；賣競品價的九成 ${formatMoney(competitor * 0.9)} 時，利潤率是 ${formatPercent(profitAt(competitor * 0.9) / (competitor * 0.9))}。`,
        );
      else
        notes.push(`建議售價和競品相差 ${formatPercent(Math.abs(gap))} 以內，價格不會是主要劣勢。`);
      if (breakeven > competitor) notes.push(`損益兩平售價已經高過競品價，跟著競品定價會賠錢。`);
    }
    if (maxDiscount < 0.15)
      notes.push(
        `最多只能打 ${formatPercent(maxDiscount, 0)} off，促銷空間很小，可以改用贈品或滿額活動。`,
      );

    const discounts = [0, 0.05, 0.1, 0.15, 0.2, 0.3];
    return {
      metrics,
      tables: [
        {
          caption: '打折後的利潤',
          headers: ['折扣', '售價', '每單利潤', '利潤率'],
          rows: discounts.map((d) => {
            const p = price * (1 - d);
            const pr = profitAt(p);
            return [
              d === 0 ? '不打折' : `${formatPercent(d, 0)} off`,
              formatMoney(p),
              formatMoney(pr),
              formatPercent(pr / p),
            ];
          }),
        },
      ],
      notes,
    };
  },
  limits: [
    '售價 = (商品成本 + 每單其他成本) ÷ (1 − 平台與金流費率 − 目標利潤率)，再往上調到選定的尾數。',
    '利潤率以售價為分母。費率以售價計算，固定的每筆手續費請併入每單其他成本。',
  ],
};

// ─── 分期付款手續費比較 ───────────────────────────────────────────

const bearerOptions = [
  { value: 'merchant', label: '商家吸收' },
  { value: 'customer', label: '消費者負擔' },
  { value: 'split', label: '各負擔一半' },
] as const;

const terms = [3, 6, 12, 24] as const;
const termDefaults: Record<(typeof terms)[number], string> = { 3: '3', 6: '4', 12: '6', 24: '10' };

const installmentFields = [
  { key: 'price', label: '售價', kind: 'money', default: '12000', unit: '元', min: 0 },
  { key: 'cost', label: '商品成本', kind: 'money', default: '7000', unit: '元', min: 0 },
  {
    key: 'bearer',
    label: '手續費由誰負擔',
    kind: 'select',
    default: 'merchant',
    options: bearerOptions,
  },
  ...terms.map(
    (t) =>
      ({
        key: `rate${t}`,
        label: `${t} 期手續費率`,
        kind: 'percent',
        default: termDefaults[t],
        unit: '%',
        min: 0,
        max: 50,
        step: 0.1,
        ...(t === 3 ? { hint: '依你的收單銀行或金流合約填寫，預設值是範例。' } : {}),
      }) satisfies FieldSpec,
  ),
] as const satisfies readonly FieldSpec[];

export const installmentFee: ToolSpec = {
  id: 'installment-fee',
  fields: installmentFields,
  compute(values) {
    const price = readNumber(values, installmentFields, 'price');
    const cost = readNumber(values, installmentFields, 'cost');
    const bearer = readText(values, 'bearer');
    if (price === 0) throw new InputError('「售價」要大於 0。');
    // Share of the fee added to what the customer pays.
    const share = bearer === 'customer' ? 1 : bearer === 'split' ? 0.5 : 0;
    const plans = terms.map((term) => {
      const rate = readNumber(values, installmentFields, `rate${term}`);
      const total = price / (1 - share * rate);
      const fee = total * rate;
      const net = total - fee;
      const profit = net - cost;
      const extra =
        net > cost ? Math.max(0, Math.ceil((100 * (price - net)) / profit - 1e-9)) : NaN;
      return { term, rate, total, fee, net, profit, margin: profit / total, extra };
    });
    const positive = plans.filter((p) => p.profit > 0);
    const recommended =
      positive.length === 0
        ? undefined
        : share === 1
          ? positive.reduce((a, b) => (b.total < a.total ? b : a))
          : positive.reduce((a, b) => (b.margin > a.margin ? b : a));

    const first = plans[0]!;
    const last = plans[plans.length - 1]!;
    const notes: string[] = [];
    for (const p of plans.filter((x) => x.profit <= 0))
      notes.push(
        `${p.term} 期每件${p.profit < 0 ? `虧 ${formatMoney(-p.profit)}` : '沒有利潤'}，不建議開放。`,
      );
    if (share < 1)
      notes.push(
        `${share === 0 ? '商家吸收手續費' : '各負擔一半'}時，${last.term} 期比 ${first.term} 期每件少賺 ${formatMoney(first.profit - last.profit)}。`,
      );
    if (share > 0)
      notes.push(
        `${last.term} 期分期時消費者總共多付 ${formatMoney(last.total - price)}，是原價的 ${formatPercent(last.total / price - 1)}。`,
      );
    if (recommended && recommended.term !== last.term && share === 0)
      notes.push(
        `要開放長期數，可以把 ${last.term} 期的手續費 ${formatMoney(last.fee)} 算進售價，或只在高單價商品提供。`,
      );

    return {
      metrics: [
        {
          label: '推薦方案每件利潤',
          value: recommended ? formatMoney(recommended.profit) : '每期都虧錢',
          tone: recommended ? 'good' : 'bad',
          ...(recommended
            ? {
                note: `${recommended.term} 期，每期 ${formatMoney(recommended.total / recommended.term)}`,
              }
            : {}),
        },
        {
          label: '一次付清每件利潤',
          value: formatMoney(price - cost),
          note: '不含一般刷卡手續費',
        },
        {
          label: `${last.term} 期商家實收`,
          value: formatMoney(last.net),
          note: `手續費 ${formatMoney(last.fee)}`,
        },
        { label: `${last.term} 期每期金額`, value: formatMoney(last.total / last.term) },
      ],
      tables: [
        {
          caption: '各期數比較',
          headers: [
            '期數',
            '手續費率',
            '消費者總付',
            '每期金額',
            '手續費',
            '商家實收',
            '每件利潤',
            '利潤率',
            '每 100 筆要多賣',
          ],
          rows: plans.map((p) => [
            `${p.term} 期`,
            pct(p.rate),
            formatMoney(p.total),
            formatMoney(p.total / p.term),
            formatMoney(p.fee),
            formatMoney(p.net),
            formatMoney(p.profit),
            formatPercent(p.margin),
            Number.isFinite(p.extra) ? `${formatNumber(p.extra)} 筆` : '—',
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '手續費以消費者總付金額計算。消費者負擔時，總付 = 售價 ÷ (1 − 費率)，商家剛好收到原價；各負擔一半時，消費者只補一半手續費。',
    '推薦方案是利潤率最高且有賺錢的期數；消費者負擔時各期利潤相同，改推消費者多付最少的期數。',
    '「每 100 筆要多賣」是和一次付清相比，要多賣幾筆分期訂單才能賺回手續費。沒有估計分期帶來的轉換率提升。',
    '各期費率依銀行和金流合約而不同，預設值只是範例。',
  ],
};

// ─── 動態定價區間 ─────────────────────────────────────────────────

const dynamicFields = [
  { key: 'cost', label: '商品成本', kind: 'money', default: '400', unit: '元', min: 0 },
  { key: 'price', label: '現在售價', kind: 'money', default: '690', unit: '元', min: 0 },
  { key: 'stock', label: '庫存', kind: 'integer', default: '600', unit: '件', min: 0 },
  { key: 'weekly', label: '預期週銷量', kind: 'integer', default: '100', unit: '件', min: 0 },
  {
    key: 'competitor',
    label: '競品售價',
    kind: 'money',
    default: '650',
    unit: '元',
    min: 0,
    hint: '沒有可比較的競品填 0。',
  },
  {
    key: 'days',
    label: '希望幾天內賣完',
    kind: 'integer',
    default: '30',
    unit: '天',
    min: 1,
    max: 365,
  },
  {
    key: 'floor',
    label: '毛利下限',
    kind: 'percent',
    default: '30',
    unit: '%',
    min: 0,
    max: 95,
    hint: '售價再低也要保住的毛利率，常見設定是 25% 到 35%。',
  },
] as const satisfies readonly FieldSpec[];

export const dynamicPricing: ToolSpec = {
  id: 'dynamic-pricing',
  fields: dynamicFields,
  compute(values) {
    const n = (key: (typeof dynamicFields)[number]['key']) =>
      readNumber(values, dynamicFields, key);
    const cost = n('cost');
    const price = n('price');
    const stock = n('stock');
    const weekly = n('weekly');
    const competitor = n('competitor');
    const days = n('days');
    const floorMargin = n('floor');
    if (price === 0) throw new InputError('「現在售價」要大於 0。');
    const floorPrice = Math.ceil(cost / (1 - floorMargin) - 1e-9);
    const daily = weekly / 7;
    const stockDays = daily > 0 ? stock / daily : Infinity;
    const pressure = stockDays / days;
    const gap = competitor > 0 ? price / competitor - 1 : 0;

    let steps: number[];
    let situation: string;
    if (stock === 0) {
      steps = [0, 0, 0];
      situation = '沒有庫存，先補貨再調價。';
    } else if (pressure > 1.2) {
      const extra = gap > 0.05 ? 0.02 : 0;
      steps = [0.03, 0.06, 0.09].map((s) => -(s + extra));
      situation = Number.isFinite(stockDays)
        ? `照目前速度要 ${formatNumber(stockDays)} 天才賣完，超過目標 ${days} 天，分段降價清庫存。`
        : '預期週銷量是 0，庫存賣不掉，分段降價換流量。';
    } else if (pressure < 0.8) {
      steps = [0.02, 0.04, 0.06];
      situation = `照目前速度 ${formatNumber(stockDays)} 天就賣完，比目標 ${days} 天快，可以分段漲價。`;
    } else {
      steps = [0, 0, 0];
      situation = `照目前速度 ${formatNumber(stockDays)} 天賣完，接近目標 ${days} 天，維持原價。`;
    }

    const plan = steps.map((step, i) => {
      const wanted = Math.round(price * (1 + step));
      const clipped = wanted < floorPrice;
      const p = clipped ? floorPrice : wanted;
      return { hours: (i + 1) * 24, step, price: p, clipped, margin: (p - cost) / p };
    });
    const first = plan[0]!;
    const last = plan[plan.length - 1]!;

    const notes = [situation];
    if (price < floorPrice)
      notes.push(`現在售價低於毛利下限的售價 ${formatMoney(floorPrice)}，建議先調回下限。`);
    else if (plan.some((p) => p.clipped))
      notes.push(
        `降價碰到毛利下限 ${formatMoney(floorPrice)}，不要再往下降；清不掉的庫存改用組合或贈品。`,
      );
    if (competitor > 0 && steps[0]! < 0 && gap > 0.05)
      notes.push(`售價比競品高 ${formatPercent(gap)}，每段多降 2% 縮小價差。`);
    if (competitor > 0 && steps[0]! > 0 && last.price > competitor)
      notes.push(
        `漲價後比競品高 ${formatPercent(last.price / competitor - 1)}，要留意轉換率是否下滑。`,
      );

    return {
      metrics: [
        {
          label: '24 小時建議售價',
          value: formatMoney(first.price),
          ...(first.clipped ? { tone: 'warn' as const } : {}),
          note:
            first.step === 0
              ? '維持原價'
              : `${first.step > 0 ? '+' : ''}${formatPercent(first.step, 0)}`,
        },
        { label: '72 小時建議售價', value: formatMoney(last.price) },
        {
          label: '毛利下限售價',
          value: formatMoney(floorPrice),
          note: `毛利率 ${pct(floorMargin)}`,
        },
        {
          label: '庫存可賣天數',
          value: Number.isFinite(stockDays) ? formatNumber(stockDays, ' 天') : '賣不完',
        },
        {
          label: '和競品價差',
          value: competitor > 0 ? `${gap >= 0 ? '+' : ''}${formatPercent(gap)}` : '—',
        },
      ],
      tables: [
        {
          caption: '調價時程',
          headers: ['時間', '調整幅度', '建議售價', '毛利率', '備註'],
          rows: plan.map((p) => [
            `${p.hours} 小時`,
            p.step === 0 ? '0%' : `${p.step > 0 ? '+' : ''}${formatPercent(p.step, 0)}`,
            formatMoney(p.price),
            formatPercent(p.margin),
            p.clipped ? '已到毛利下限' : '',
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '庫存可賣天數 = 庫存 ÷ (預期週銷量 ÷ 7)。超過目標天數 1.2 倍時每 24 小時降 3%，低於 0.8 倍時每 24 小時漲 2%，其他情況維持原價。',
    '降價時若售價比競品高 5% 以上，每段多降 2%。建議售價不會低於成本 ÷ (1 − 毛利下限)。',
    '這是固定規則的試算，沒有估計價格彈性和時段差異；調價後請觀察實際銷量再修正。',
  ],
};

// ─── 訂閱方案定價 ─────────────────────────────────────────────────

const subscriptionFields = [
  {
    key: 'cost',
    label: '每月商品與出貨成本',
    kind: 'money',
    default: '350',
    unit: '元',
    min: 0,
  },
  {
    key: 'churn',
    label: '每月流失率',
    kind: 'percent',
    default: '8',
    unit: '%',
    min: 0,
    max: 99,
    step: 0.1,
    hint: '每個月取消訂閱的訂戶比例。',
  },
  { key: 'cac', label: '每位訂戶取得成本', kind: 'money', default: '600', unit: '元', min: 0 },
  { key: 'monthly', label: '月付價格', kind: 'money', default: '699', unit: '元/月', min: 0 },
  {
    key: 'quarterly',
    label: '季付價格',
    kind: 'money',
    default: '1890',
    unit: '元/季',
    min: 0,
    hint: '不提供填 0。',
  },
  {
    key: 'annual',
    label: '年付價格',
    kind: 'money',
    default: '6990',
    unit: '元/年',
    min: 0,
    hint: '不提供填 0。',
  },
] as const satisfies readonly FieldSpec[];

interface PlanResult {
  name: string;
  months: number;
  price: number;
  revenue: number;
  profit: number;
  breakeven: number;
}

/**
 * Expected 12-month numbers for one subscriber of a plan billed every
 * `months` months. Subscribers can only cancel at renewal; the monthly churn
 * rate compounds over each billing period.
 */
function simulatePlan(
  name: string,
  months: number,
  price: number,
  cost: number,
  churn: number,
  cac: number,
): PlanResult {
  let revenue = 0;
  let spent = cac;
  let breakeven = Infinity;
  for (let m = 0; m < 12; m++) {
    const period = Math.floor(m / months) * months;
    const alive = (1 - churn) ** period;
    if (m % months === 0) revenue += price * alive;
    spent += cost * alive;
    if (!Number.isFinite(breakeven) && revenue - spent >= -1e-9) breakeven = m + 1;
  }
  return { name, months, price, revenue, profit: revenue - spent, breakeven };
}

export const subscriptionPricing: ToolSpec = {
  id: 'subscription-pricing',
  fields: subscriptionFields,
  compute(values) {
    const n = (key: (typeof subscriptionFields)[number]['key']) =>
      readNumber(values, subscriptionFields, key);
    const cost = n('cost');
    const churn = n('churn');
    const cac = n('cac');
    const monthly = n('monthly');
    const quarterly = n('quarterly');
    const annual = n('annual');
    if (monthly === 0) throw new InputError('「月付價格」要大於 0。');

    const offered = [
      { name: '月付', months: 1, price: monthly },
      { name: '季付', months: 3, price: quarterly },
      { name: '年付', months: 12, price: annual },
    ].filter((p) => p.price > 0);
    const run = (c: number) =>
      offered.map((p) => simulatePlan(p.name, p.months, p.price, cost, c, cac));
    const plans = run(churn);
    const best = plans.reduce((a, b) => (b.profit > a.profit ? b : a));
    const monthlyPlan = plans[0]!;

    const list = monthly * 12;
    // Annual price where its 12-month profit equals the monthly plan's.
    const parity = 12 * cost + (monthlyPlan.profit + cac);
    const parityDiscount = 1 - parity / list;
    const floorDiscount = 1 - (12 * cost) / list;
    const annualDiscount = annual > 0 ? 1 - annual / list : NaN;
    const retained = (1 - churn) ** 12;

    const notes: string[] = [];
    if (monthly <= cost) notes.push('月付價格沒有高過每月成本，訂戶越久虧越多。');
    if (annual > 0) {
      if (annualDiscount > parityDiscount)
        notes.push(
          `年付折扣 ${formatPercent(annualDiscount)} 超過和月付打平的 ${formatPercent(Math.max(0, parityDiscount))}，年付會比月付少賺。`,
        );
      else
        notes.push(
          `年付折扣 ${formatPercent(annualDiscount)} 在和月付打平的 ${formatPercent(parityDiscount)} 以內，鼓勵年付不會少賺。`,
        );
    }
    if (churn > 0.1)
      notes.push(
        `每月流失率超過 10%，一年後只剩 ${formatPercent(retained)} 的訂戶，先改善留存再談價格。`,
      );
    for (const p of plans.filter((x) => !Number.isFinite(x.breakeven)))
      notes.push(`${p.name}在 12 個月內賺不回取得成本。`);

    const breakevenText = (p: PlanResult) =>
      Number.isFinite(p.breakeven) ? `第 ${p.breakeven} 個月` : '超過 12 個月';

    return {
      metrics: [
        {
          label: '12 個月毛利最高',
          value: best.name,
          tone: best.profit > 0 ? 'good' : 'bad',
          note: `每位訂戶 ${formatMoney(best.profit)}`,
        },
        { label: '月付回本', value: breakevenText(monthlyPlan) },
        {
          label: '年付折扣上限',
          value: parityDiscount > 0 ? formatPercent(parityDiscount) : '不能打折',
          note: '超過就比月付少賺',
        },
        {
          label: '毛利紅線折扣',
          value: floorDiscount > 0 ? formatPercent(floorDiscount) : '不能打折',
          note: '超過年付就沒有毛利',
        },
        { label: '一年後留存', value: formatPercent(retained) },
      ],
      tables: [
        {
          caption: '每位訂戶的 12 個月試算',
          headers: ['方案', '每月等值價格', '回本', '12 個月營收', '12 個月毛利（扣取得成本）'],
          rows: plans.map((p) => [
            p.name,
            formatMoney(p.price / p.months),
            breakevenText(p),
            formatMoney(p.revenue),
            formatMoney(p.profit),
          ]),
        },
        {
          caption: '流失率變高時的 12 個月毛利',
          headers: ['每月流失率', ...plans.map((p) => p.name)],
          rows: [1, 1.5, 2].map((k) => {
            const c = Math.min(0.99, churn * k);
            return [formatPercent(c), ...run(c).map((p) => formatMoney(p.profit))];
          }),
        },
      ],
      notes,
    };
  },
  limits: [
    '訂戶只在續約時取消：月付每月、季付每 3 個月、年付 12 個月內不流失。第 t 個月還在的比例 = (1 − 每月流失率)^t。',
    '12 個月毛利 = 預期收到的訂閱費 − 每月成本 − 取得成本；回本是累積毛利第一次轉正的月份。',
    '年付折扣以月付價格 × 12 為原價。折扣上限讓年付和月付的 12 個月毛利相同；毛利紅線讓年付價格剛好等於 12 個月成本。',
    '沒有考慮退款、金流手續費和年付訂戶隔年的續約率。',
  ],
};

export const tools: readonly ToolSpec[] = [
  shopeeFee,
  platformCompare,
  targetPrice,
  installmentFee,
  dynamicPricing,
  subscriptionPricing,
];
