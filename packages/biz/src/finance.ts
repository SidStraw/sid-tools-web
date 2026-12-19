import {
  formatMoney,
  formatPercent,
  formatTimes,
  InputError,
  readNumber,
  type FieldSpec,
  type ToolSpec,
} from './format';
import { tools as pricing } from './finance/pricing';
import { tools as promo } from './finance/promo';
import { tools as growth } from './finance/growth';
import { tools as accounting } from './finance/accounting';
import { tools as logistics } from './finance/logistics';

const roasFields = [
  { key: 'spend', label: '廣告花費', kind: 'money', default: '30000', unit: '元', min: 0 },
  { key: 'revenue', label: '廣告帶來的營收', kind: 'money', default: '120000', unit: '元', min: 0 },
  {
    key: 'margin',
    label: '毛利率',
    kind: 'percent',
    default: '40',
    unit: '%',
    min: 0,
    max: 100,
    hint: '營收扣掉商品成本、運費和平台抽成後剩下的比例。',
  },
  { key: 'orders', label: '訂單數', kind: 'integer', default: '300', unit: '筆', min: 0 },
] as const satisfies readonly FieldSpec[];

export const roas: ToolSpec = {
  id: 'roas',
  fields: roasFields,
  compute(values) {
    const spend = readNumber(values, roasFields, 'spend');
    const revenue = readNumber(values, roasFields, 'revenue');
    const margin = readNumber(values, roasFields, 'margin');
    const orders = readNumber(values, roasFields, 'orders');
    if (spend === 0) throw new InputError('「廣告花費」要大於 0。');
    const ratio = revenue / spend;
    const grossProfit = revenue * margin;
    const net = grossProfit - spend;
    const breakeven = margin > 0 ? 1 / margin : Infinity;
    const profitable = ratio >= breakeven;
    return {
      metrics: [
        { label: 'ROAS', value: formatTimes(ratio), tone: profitable ? 'good' : 'bad' },
        {
          label: '損益兩平 ROAS',
          value: margin > 0 ? formatTimes(breakeven) : '無法打平',
          note: '1 ÷ 毛利率',
        },
        { label: '扣掉廣告費後的毛利', value: formatMoney(net), tone: net >= 0 ? 'good' : 'bad' },
        { label: '每筆訂單取得成本', value: orders > 0 ? formatMoney(spend / orders) : '—' },
        { label: '廣告投資報酬率', value: formatPercent(net / spend) },
      ],
      notes: [
        margin === 0
          ? '毛利率是 0，賣再多都無法回收廣告費。'
          : profitable
            ? `ROAS 比損益兩平點高 ${formatTimes(ratio - breakeven)}，扣掉廣告費後還有毛利。`
            : `ROAS 比損益兩平點低 ${formatTimes(breakeven - ratio)}，這筆廣告在虧錢。`,
      ],
    };
  },
  limits: [
    '只計算毛利和廣告費。退貨、人力和固定成本沒有算進去；要算進去，請調低毛利率。',
    '營收用廣告平台回報的數字，不同歸因設定會讓營收差很多。',
  ],
};

const discountFields = [
  { key: 'price', label: '原價', kind: 'money', default: '599', unit: '元', min: 0 },
  {
    key: 'discount',
    label: '折扣',
    kind: 'percent',
    default: '20',
    unit: '% off',
    min: 0,
    max: 100,
    hint: '打八折填 20。',
  },
  { key: 'cost', label: '商品成本', kind: 'money', default: '250', unit: '元', min: 0 },
  {
    key: 'platform',
    label: '平台抽成',
    kind: 'percent',
    default: '10',
    unit: '%',
    min: 0,
    max: 100,
  },
  {
    key: 'payment',
    label: '金流手續費',
    kind: 'percent',
    default: '2',
    unit: '%',
    min: 0,
    max: 100,
  },
  { key: 'shipping', label: '每單運費', kind: 'money', default: '60', unit: '元', min: 0 },
  { key: 'packaging', label: '包材', kind: 'money', default: '15', unit: '元', min: 0 },
] as const satisfies readonly FieldSpec[];

export const discountProfit: ToolSpec = {
  id: 'discount-profit',
  fields: discountFields,
  compute(values) {
    const price = readNumber(values, discountFields, 'price');
    const discount = readNumber(values, discountFields, 'discount');
    const cost = readNumber(values, discountFields, 'cost');
    const platform = readNumber(values, discountFields, 'platform');
    const payment = readNumber(values, discountFields, 'payment');
    const shipping = readNumber(values, discountFields, 'shipping');
    const packaging = readNumber(values, discountFields, 'packaging');
    const feeRate = platform + payment;
    if (feeRate >= 1) throw new InputError('平台抽成加金流手續費不能達到 100%。');
    const sale = price * (1 - discount);
    const fees = sale * feeRate;
    const fixed = cost + shipping + packaging;
    const profit = sale - fees - fixed;
    const breakevenPrice = fixed / (1 - feeRate);
    const maxDiscount = price > 0 ? Math.max(0, 1 - breakevenPrice / price) : 0;
    return {
      metrics: [
        { label: '每單利潤', value: formatMoney(profit), tone: profit >= 0 ? 'good' : 'bad' },
        { label: '利潤率', value: sale > 0 ? formatPercent(profit / sale) : '—' },
        { label: '折扣後售價', value: formatMoney(sale) },
        { label: '損益兩平售價', value: formatMoney(breakevenPrice) },
        {
          label: '最多可以打',
          value: maxDiscount > 0 ? `${formatPercent(maxDiscount, 0)} off` : '不能打折',
          note: '超過就會虧錢',
        },
      ],
      tables: [
        {
          caption: '每單成本拆解',
          headers: ['項目', '金額', '占售價'],
          rows: [
            ['商品成本', formatMoney(cost), sale > 0 ? formatPercent(cost / sale) : '—'],
            ['平台抽成與金流', formatMoney(fees), formatPercent(feeRate)],
            ['運費', formatMoney(shipping), sale > 0 ? formatPercent(shipping / sale) : '—'],
            ['包材', formatMoney(packaging), sale > 0 ? formatPercent(packaging / sale) : '—'],
            ['利潤', formatMoney(profit), sale > 0 ? formatPercent(profit / sale) : '—'],
          ],
        },
      ],
    };
  },
  limits: ['抽成和手續費以折扣後售價計算。各平台的費率不同，請照你的後台填寫。'],
};

export const tools: readonly ToolSpec[] = [
  roas,
  discountProfit,
  ...pricing,
  ...promo,
  ...growth,
  ...accounting,
  ...logistics,
];
