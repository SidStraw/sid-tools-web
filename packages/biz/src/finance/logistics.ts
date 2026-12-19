import {
  formatMoney,
  formatNumber,
  formatPercent,
  InputError,
  readNumber,
  readText,
  readToggle,
  type FieldSpec,
  type ResultTable,
  type ToolSpec,
} from '../format';
import { CHECKED, cellNumber, isNumeric, normalQuantile, parseRows, type Row } from './shared';

/** Skips a leading header row: one whose cells after the first are all text. */
function dataRows(text: string): Row[] {
  const rows = parseRows(text);
  if (rows[0] && !rows[0].cells.slice(1).some((c) => isNumeric(c))) rows.shift();
  return rows;
}

/** Rounds up, ignoring float noise, and never returns -0. */
const ceil = (value: number) => Math.ceil(value - 1e-9) || 0;

// ---------------------------------------------------------------------------
// landed-cost：進口到岸成本
// ---------------------------------------------------------------------------

/** 推廣貿易服務費：完稅價格 × 0.04%，算出來 100 元以下免徵。 */
const TRADE_FEE_RATE = 0.0004;
const TRADE_FEE_EXEMPT = 100;
/** 同批完稅價格 2,000 元以下免徵關稅、貨物稅及營業稅。 */
const LOW_VALUE_LIMIT = 2000;
const IMPORT_VAT = 0.05;
const MAX_ITEMS = 300;

const landedFields = [
  {
    key: 'items',
    label: '商品明細',
    kind: 'textarea',
    rows: 6,
    default:
      '品名,外幣單價,數量,關稅稅率%,貨物稅稅率%\n商品 A,8.5,100,5,0\n商品 B,22,40,0,0\n商品 C,30,20,10,10',
    hint: '每行一項：品名、外幣單價、數量、關稅稅率、貨物稅稅率。稅率請查海關進口稅則，預設是範例。',
  },
  {
    key: 'rate',
    label: '匯率',
    kind: 'number',
    default: '32',
    unit: '元',
    min: 0,
    hint: '1 單位外幣換多少新臺幣，以海關每旬公告的報關匯率為準。',
  },
  { key: 'freight', label: '國際運費', kind: 'money', default: '3000', unit: '元', min: 0 },
  { key: 'insurance', label: '保險費', kind: 'money', default: '200', unit: '元', min: 0 },
  { key: 'brokerage', label: '報關費', kind: 'money', default: '1500', unit: '元', min: 0 },
  { key: 'domestic', label: '境內運費', kind: 'money', default: '800', unit: '元', min: 0 },
  { key: 'other', label: '其他費用', kind: 'money', default: '0', unit: '元', min: 0 },
  {
    key: 'allocation',
    label: '雜費分攤方式',
    kind: 'select',
    default: 'value',
    options: [
      { value: 'value', label: '依貨價比例' },
      { value: 'quantity', label: '依數量' },
    ],
    hint: '國際運費、保險費、報關費、境內運費和其他費用攤到每件的方式。',
  },
  {
    key: 'lowValue',
    label: '適用完稅價格 2,000 元以下免稅',
    kind: 'toggle',
    default: 'true',
    hint: '半年內第 7 次起、菸酒和關稅配額農產品不適用，請取消勾選。',
  },
] as const satisfies readonly FieldSpec[];

interface ImportItem {
  name: string;
  price: number;
  quantity: number;
  duty: number;
  excise: number;
}

function readItems(text: string): ImportItem[] {
  const rows = dataRows(text);
  if (rows.length === 0) throw new InputError('請在「商品明細」至少填一項商品。');
  if (rows.length > MAX_ITEMS) throw new InputError(`「商品明細」最多 ${MAX_ITEMS} 項。`);
  return rows.map((row) => {
    const quantity = cellNumber(row, 2, '數量', { min: 1 });
    if (!Number.isInteger(quantity)) throw new InputError(`第 ${row.line} 行的「數量」要填整數。`);
    const excise = cellNumber(row, 4, '貨物稅稅率', { min: 0, max: 100, optional: true });
    return {
      name: row.cells[0] || `第 ${row.line} 行`,
      price: cellNumber(row, 1, '外幣單價', { min: 0 }),
      quantity,
      duty: cellNumber(row, 3, '關稅稅率', { min: 0, max: 100 }) / 100,
      excise: Number.isNaN(excise) ? 0 : excise / 100,
    };
  });
}

export const landedCost: ToolSpec = {
  id: 'landed-cost',
  fields: landedFields,
  compute(values) {
    const items = readItems(readText(values, 'items'));
    const rate = readNumber(values, landedFields, 'rate');
    const freight = readNumber(values, landedFields, 'freight');
    const insurance = readNumber(values, landedFields, 'insurance');
    const brokerage = readNumber(values, landedFields, 'brokerage');
    const domestic = readNumber(values, landedFields, 'domestic');
    const other = readNumber(values, landedFields, 'other');
    const byQuantity = readText(values, 'allocation') === 'quantity';
    if (rate === 0) throw new InputError('「匯率」要大於 0。');

    const goods = items.map((i) => i.price * i.quantity * rate);
    const totalGoods = goods.reduce((a, b) => a + b, 0);
    const totalQuantity = items.reduce((a, i) => a + i.quantity, 0);
    if (totalGoods === 0) throw new InputError('商品貨價合計要大於 0。');
    const cif = totalGoods + freight + insurance;
    const exempt = readToggle(values, 'lowValue') && cif <= LOW_VALUE_LIMIT;
    const rawTradeFee = cif * TRADE_FEE_RATE;
    const tradeFee = rawTradeFee <= TRADE_FEE_EXEMPT ? 0 : rawTradeFee;
    const charges = freight + insurance + brokerage + domestic + other;

    const lines = items.map((item, index) => {
      const valueShare = goods[index]! / totalGoods;
      // Customs value per line apportions freight and insurance by goods value.
      const lineCif = goods[index]! + (freight + insurance) * valueShare;
      const duty = exempt ? 0 : lineCif * item.duty;
      const excise = exempt ? 0 : (lineCif + duty) * item.excise;
      const vat = exempt ? 0 : (lineCif + duty + excise) * IMPORT_VAT;
      const share = byQuantity ? item.quantity / totalQuantity : valueShare;
      const total = goods[index]! + charges * share + duty + excise + vat + tradeFee * valueShare;
      return { item, goods: goods[index]!, duty, excise, vat, total };
    });
    const duty = lines.reduce((a, l) => a + l.duty, 0);
    const excise = lines.reduce((a, l) => a + l.excise, 0);
    const vat = lines.reduce((a, l) => a + l.vat, 0);
    const taxes = duty + excise + vat + tradeFee;
    const landed = cif + taxes + brokerage + domestic + other;
    const pct = (n: number) => formatPercent(n / landed);

    const notes: string[] = [];
    if (exempt)
      notes.push(`完稅價格 ${formatMoney(cif)}，在 2,000 元以下，免徵關稅、貨物稅和營業稅。`);
    else if (cif <= LOW_VALUE_LIMIT)
      notes.push('完稅價格在 2,000 元以下，但你取消了低價免稅，所以照常課稅。');
    else if (cif - LOW_VALUE_LIMIT < totalGoods * 0.1)
      notes.push(
        `完稅價格只比 2,000 元多 ${formatMoney(cif - LOW_VALUE_LIMIT)}，超過門檻就要全額課稅，不是只課超過的部分。`,
      );
    if (vat > 0)
      notes.push(
        `一般營業人的進口營業稅 ${formatMoney(vat)} 可以當進項稅額扣抵，扣抵後到岸成本是 ${formatMoney(landed - vat)}。`,
      );
    if (tradeFee === 0 && !exempt && rawTradeFee > 0)
      notes.push('推廣貿易服務費算出來在 100 元以下，免徵。');
    const biggest = lines.reduce((a, b) =>
      b.total / b.item.quantity > a.total / a.item.quantity ? b : a,
    );
    if (lines.length > 1)
      notes.push(
        `每件到岸成本最高的是「${biggest.item.name}」，${formatMoney(biggest.total / biggest.item.quantity)}。`,
      );

    return {
      metrics: [
        { label: '到岸總成本', value: formatMoney(landed) },
        { label: '完稅價格', value: formatMoney(cif), note: '貨價 + 國際運費 + 保險費' },
        { label: '進口稅費合計', value: formatMoney(taxes), note: '關稅、貨物稅、營業稅和推貿費' },
        {
          label: '稅費占到岸成本',
          value: pct(taxes),
          ...(exempt ? { tone: 'good' as const } : {}),
        },
        { label: '平均每件到岸成本', value: formatMoney(landed / totalQuantity) },
      ],
      tables: [
        {
          caption: '每項商品的稅費與到岸成本',
          headers: ['品名', '數量', '貨價', '關稅', '貨物稅', '營業稅', '每件到岸成本'],
          rows: lines.map((l) => [
            l.item.name,
            formatNumber(l.item.quantity),
            formatMoney(l.goods),
            formatMoney(l.duty),
            formatMoney(l.excise),
            formatMoney(l.vat),
            formatMoney(l.total / l.item.quantity),
          ]),
        },
        {
          caption: '到岸成本組成',
          headers: ['項目', '金額', '占比'],
          rows: [
            ['商品貨價', formatMoney(totalGoods), pct(totalGoods)],
            ['國際運費與保險', formatMoney(freight + insurance), pct(freight + insurance)],
            ['關稅', formatMoney(duty), pct(duty)],
            ['貨物稅', formatMoney(excise), pct(excise)],
            ['營業稅', formatMoney(vat), pct(vat)],
            ['推廣貿易服務費', formatMoney(tradeFee), pct(tradeFee)],
            ['報關費', formatMoney(brokerage), pct(brokerage)],
            ['境內運費與其他', formatMoney(domestic + other), pct(domestic + other)],
          ],
        },
      ],
      notes,
    };
  },
  limits: [
    '完稅價格 = 貨價 + 運到臺灣的運費 + 保險費；關稅 = 完稅價格 × 關稅稅率；貨物稅 = (完稅價格 + 關稅) × 貨物稅稅率；營業稅 = (完稅價格 + 關稅 + 貨物稅) × 5%；推廣貿易服務費 = 完稅價格 × 0.04%，100 元以下免徵。',
    '國際運費和保險費依貨價比例攤進每項商品的完稅價格；分攤方式只影響每件到岸成本的雜費。',
    '只計算從價稅。從量稅、反傾銷稅、菸酒稅、特種貨物及勞務稅沒有算進去。',
    '海關以元為單位計算稅額，實際金額可能和這裡差幾元。',
    '稅率和匯率由你自己填，請以海關進口稅則和報關匯率為準。',
  ],
  sources: [
    {
      label: '財政部關務署：進口貨物應繳之稅費',
      url: 'https://web.customs.gov.tw/singlehtml/1207?cntId=cus1_93288_1207',
      checked: CHECKED,
    },
    {
      label: '財政部稅務入口網：網路交易應注意事項（進口）',
      url: 'https://www.etax.nat.gov.tw/etwmain/tax-info/network-transaction-taxtation-area/seller/import-notice',
      checked: CHECKED,
    },
    {
      label: '經濟部國際貿易署：推廣貿易服務費',
      url: 'https://www.trade.gov.tw/FAQ/Detail.aspx?nodeid=4561',
      checked: CHECKED,
    },
  ],
};

// ---------------------------------------------------------------------------
// cross-border-profit：跨境銷售利潤
// ---------------------------------------------------------------------------

const crossBorderFields = [
  { key: 'cost', label: '商品成本', kind: 'money', default: '300', unit: '元', min: 0 },
  {
    key: 'handling',
    label: '包材與處理費',
    kind: 'money',
    default: '30',
    unit: '元',
    min: 0,
  },
  {
    key: 'payment',
    label: '金流手續費',
    kind: 'percent',
    default: '3',
    unit: '%',
    min: 0,
    max: 100,
  },
  {
    key: 'fx',
    label: '匯兌損失',
    kind: 'percent',
    default: '1.5',
    unit: '%',
    min: 0,
    max: 100,
    hint: '外幣換回新臺幣時被扣的匯差和手續費。',
  },
  {
    key: 'target',
    label: '目標利潤率',
    kind: 'percent',
    default: '15',
    unit: '%',
    min: 0,
    max: 100,
  },
  {
    key: 'markets',
    label: '各市場條件',
    kind: 'textarea',
    rows: 8,
    default:
      '市場,匯率,當地售價,每件國際運費,關稅%,進口稅%,平台抽成%\n日本,0.21,3980,250,0,10,10\n韓國,0.023,39000,220,8,10,10\n新加坡,24,39,200,0,9,12\n馬來西亞,7,129,180,0,10,12\n泰國,0.95,990,200,10,7,10\n美國,32,39.9,350,15,0,15\n歐洲,35,36.9,380,0,20,15',
    hint: '每行一個市場：市場、匯率（1 單位當地貨幣換多少新臺幣）、當地售價、每件國際運費（新臺幣）、關稅、進口稅、平台抽成。預設數字是範例，請換成你的報價和最新匯率。',
  },
] as const satisfies readonly FieldSpec[];

interface Market {
  name: string;
  rate: number;
  price: number;
  shipping: number;
  duty: number;
  tax: number;
  platform: number;
}

function readMarkets(text: string): Market[] {
  const rows = dataRows(text);
  if (rows.length === 0) throw new InputError('請在「各市場條件」至少填一個市場。');
  return rows.map((row) => ({
    name: row.cells[0] || `第 ${row.line} 行`,
    rate: cellNumber(row, 1, '匯率', { min: 0 }),
    price: cellNumber(row, 2, '當地售價', { min: 0 }),
    shipping: cellNumber(row, 3, '每件國際運費', { min: 0 }),
    duty: cellNumber(row, 4, '關稅', { min: 0, max: 100 }) / 100,
    tax: cellNumber(row, 5, '進口稅', { min: 0, max: 100 }) / 100,
    platform: cellNumber(row, 6, '平台抽成', { min: 0, max: 100 }) / 100,
  }));
}

export const crossBorderProfit: ToolSpec = {
  id: 'cross-border-profit',
  fields: crossBorderFields,
  compute(values) {
    const cost = readNumber(values, crossBorderFields, 'cost');
    const handling = readNumber(values, crossBorderFields, 'handling');
    const payment = readNumber(values, crossBorderFields, 'payment');
    const fx = readNumber(values, crossBorderFields, 'fx');
    const target = readNumber(values, crossBorderFields, 'target');
    const markets = readMarkets(readText(values, 'markets'));

    const results = markets.map((m) => {
      const revenue = m.price * m.rate;
      const duty = revenue * m.duty;
      const tax = (revenue + duty) * m.tax;
      const fees = revenue * (m.platform + payment);
      const fxLoss = revenue * fx;
      const profit = revenue - cost - handling - m.shipping - duty - tax - fees - fxLoss;
      return {
        m,
        revenue,
        taxes: duty + tax,
        fees,
        fxLoss,
        profit,
        margin: revenue > 0 ? profit / revenue : -Infinity,
      };
    });
    const best = results.reduce((a, b) => (b.profit > a.profit ? b : a));
    const losing = results.filter((r) => r.profit < 0);
    const thin = results.filter((r) => r.profit >= 0 && r.margin < target);
    const notes: string[] = [];
    if (losing.length)
      notes.push(`${losing.map((r) => r.m.name).join('、')}每賣一件會虧錢，要調高售價或降低運費。`);
    if (thin.length)
      notes.push(
        `${thin.map((r) => r.m.name).join('、')}有賺錢，但利潤率低於目標 ${formatPercent(target, 0)}。`,
      );
    const heavy = results.filter((r) => r.revenue > 0 && r.m.shipping / r.revenue > 0.2);
    if (heavy.length)
      notes.push(
        `${heavy.map((r) => r.m.name).join('、')}的國際運費超過售價的 20%，可以考慮集運或海外倉。`,
      );
    if (!losing.length && !thin.length)
      notes.push(`每個市場的利潤率都達到目標 ${formatPercent(target, 0)}。`);

    return {
      metrics: [
        {
          label: '利潤最高的市場',
          value: `${best.m.name} ${formatMoney(best.profit)}`,
          tone: best.profit >= 0 ? 'good' : 'bad',
          note: '每件利潤',
        },
        {
          label: `${best.m.name}的利潤率`,
          value: best.revenue > 0 ? formatPercent(best.margin) : '—',
        },
        {
          label: '有賺錢的市場',
          value: `${results.length - losing.length} / ${results.length} 個`,
          tone: losing.length ? 'warn' : 'good',
        },
        {
          label: '每件固定成本',
          value: formatMoney(cost + handling),
          note: '商品成本 + 包材與處理費',
        },
      ],
      tables: [
        {
          caption: '各市場每件成本與利潤（新臺幣）',
          headers: [
            '市場',
            '售價',
            '國際運費',
            '關稅與進口稅',
            '平台與金流',
            '匯兌損失',
            '利潤',
            '利潤率',
          ],
          rows: results.map((r) => [
            r.m.name,
            formatMoney(r.revenue),
            formatMoney(r.m.shipping),
            formatMoney(r.taxes),
            formatMoney(r.fees),
            formatMoney(r.fxLoss),
            formatMoney(r.profit),
            r.revenue > 0 ? formatPercent(r.margin) : '—',
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '假設由你負擔進口稅費（完稅後交貨）。關稅 = 售價換算新臺幣 × 關稅稅率；進口稅 = (售價 + 關稅) × 進口稅率。',
    '各國的低價免稅門檻、依 HS Code 分類的稅率和平台的其他費用沒有算進去，請照你的實際條件調整。',
    '平台抽成、金流手續費和匯兌損失都以售價計算。',
    '預設的匯率、稅率、運費和抽成都是範例，不代表各國現行規定或平台費率。',
  ],
};

// ---------------------------------------------------------------------------
// shipping-compare：物流運費比較
// ---------------------------------------------------------------------------

const shippingFields = [
  { key: 'length', label: '長', kind: 'number', default: '30', unit: '公分', min: 0 },
  { key: 'width', label: '寬', kind: 'number', default: '20', unit: '公分', min: 0 },
  { key: 'height', label: '高', kind: 'number', default: '15', unit: '公分', min: 0 },
  { key: 'weight', label: '實際重量', kind: 'number', default: '1.5', unit: '公斤', min: 0 },
  { key: 'monthly', label: '每月出貨量', kind: 'integer', default: '500', unit: '件', min: 0 },
  {
    key: 'rates',
    label: '物流費率',
    kind: 'textarea',
    rows: 9,
    default:
      '物流,三邊合計上限(公分),重量上限(公斤),運費,材積係數,到貨天數\n宅配常溫,60,20,130,0,1\n宅配常溫,90,20,170,0,1\n宅配常溫,120,20,210,0,1\n宅配常溫,150,20,250,0,1\n超商店到店,105,5,60,0,3\n郵局包裹,150,5,120,0,2\n郵局包裹,150,10,150,0,2\n郵局包裹,150,20,200,0,2',
    hint: '每行一個計費級距：物流、三邊合計上限、重量上限、運費、材積係數（不算材積填 0）、到貨天數。預設是範例費率，請改成你的合約價。',
  },
] as const satisfies readonly FieldSpec[];

interface Tier {
  carrier: string;
  maxSize: number;
  maxWeight: number;
  price: number;
  divisor: number;
  days: string;
}

function readTiers(text: string): Tier[] {
  const rows = dataRows(text);
  if (rows.length === 0) throw new InputError('請在「物流費率」至少填一個計費級距。');
  return rows.map((row) => {
    const divisor = cellNumber(row, 4, '材積係數', { min: 0, optional: true });
    return {
      carrier: row.cells[0] || `第 ${row.line} 行`,
      maxSize: cellNumber(row, 1, '三邊合計上限', { min: 0 }),
      maxWeight: cellNumber(row, 2, '重量上限', { min: 0 }),
      price: cellNumber(row, 3, '運費', { min: 0 }),
      divisor: Number.isNaN(divisor) ? 0 : divisor,
      days: row.cells[5] ?? '',
    };
  });
}

export const shippingCompare: ToolSpec = {
  id: 'shipping-compare',
  fields: shippingFields,
  compute(values) {
    const length = readNumber(values, shippingFields, 'length');
    const width = readNumber(values, shippingFields, 'width');
    const height = readNumber(values, shippingFields, 'height');
    const weight = readNumber(values, shippingFields, 'weight');
    const monthly = readNumber(values, shippingFields, 'monthly');
    if (length === 0 || width === 0 || height === 0) throw new InputError('長、寬、高都要大於 0。');
    const tiers = readTiers(readText(values, 'rates'));
    const size = length + width + height;
    const volume = length * width * height;

    const carriers = [...new Set(tiers.map((t) => t.carrier))].map((carrier) => {
      const own = tiers.filter((t) => t.carrier === carrier);
      const fitting = own
        .map((t) => ({
          t,
          billable: t.divisor > 0 ? Math.max(weight, volume / t.divisor) : weight,
        }))
        .filter(({ t, billable }) => size <= t.maxSize && billable <= t.maxWeight)
        .sort((a, b) => a.t.price - b.t.price);
      const pick = fitting[0];
      const billable = own[0]!.divisor > 0 ? Math.max(weight, volume / own[0]!.divisor) : weight;
      return { carrier, pick, billable: pick?.billable ?? billable, days: own[0]!.days };
    });
    const usable = carriers.filter((c) => c.pick).sort((a, b) => a.pick!.t.price - b.pick!.t.price);
    const cheapest = usable[0];
    const priciest = usable.at(-1);
    const daysText = (d: string) => (d === '' ? '—' : `${d} 天`);

    const notes: string[] = [];
    const rejected = carriers.filter((c) => !c.pick).map((c) => c.carrier);
    if (rejected.length) notes.push(`${rejected.join('、')}的尺寸或重量上限裝不下這個包裹。`);
    if (cheapest && priciest && priciest !== cheapest && monthly > 0)
      notes.push(
        `用${cheapest.carrier}比${priciest.carrier}每月省 ${formatMoney((priciest.pick!.t.price - cheapest.pick!.t.price) * monthly)}。`,
      );
    const volumetric = carriers.find((c) => c.pick && c.billable > weight);
    if (volumetric)
      notes.push(
        `${volumetric.carrier}按材積計費，計費重量 ${formatNumber(volumetric.billable, ' 公斤')}，比實際重量重；縮小包裝可以降低運費。`,
      );

    return {
      metrics: [
        {
          label: '最省運費',
          value: cheapest
            ? `${formatMoney(cheapest.pick!.t.price)}（${cheapest.carrier}）`
            : '沒有可用的物流',
          tone: cheapest ? 'good' : 'bad',
        },
        { label: '三邊合計', value: formatNumber(size, ' 公分') },
        { label: '實際重量', value: formatNumber(weight, ' 公斤') },
        {
          label: '每月運費',
          value: cheapest ? formatMoney(cheapest.pick!.t.price * monthly) : '—',
          ...(cheapest ? { note: `用${cheapest.carrier}出 ${formatNumber(monthly)} 件` } : {}),
        },
      ],
      tables: [
        {
          caption: '各物流運費',
          headers: ['物流', '計費重量', '適用級距', '單件運費', '每月運費', '到貨天數'],
          rows: carriers.map((c) =>
            c.pick
              ? [
                  c.carrier,
                  formatNumber(c.billable, ' 公斤'),
                  `${formatNumber(c.pick.t.maxSize)} 公分／${formatNumber(c.pick.t.maxWeight)} 公斤`,
                  formatMoney(c.pick.t.price),
                  formatMoney(c.pick.t.price * monthly),
                  daysText(c.days),
                ]
              : [
                  c.carrier,
                  formatNumber(c.billable, ' 公斤'),
                  '超過上限',
                  '—',
                  '—',
                  daysText(c.days),
                ],
          ),
        },
      ],
      notes,
    };
  },
  limits: [
    '同一家物流有多個級距時，取裝得下的級距中最便宜的一個。',
    '有填材積係數的物流，計費重量取實際重量和材積重量（長 × 寬 × 高 ÷ 材積係數）較大者。',
    '預設費率是範例，不是各家物流的現行牌價；偏遠地區、離島、冷藏和代收貨款的加價沒有算進去。',
  ],
};

// ---------------------------------------------------------------------------
// fulfillment-capacity：檔期出貨產能
// ---------------------------------------------------------------------------

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'] as const;

const fulfillmentFields = [
  { key: 'people', label: '打包人數', kind: 'integer', default: '4', unit: '人', min: 1, max: 500 },
  {
    key: 'perHour',
    label: '每人每小時打包單數',
    kind: 'number',
    default: '20',
    unit: '單',
    min: 0,
    hint: '檔期品項雜、新手多，建議先用平常速度的七成。',
  },
  {
    key: 'cutoffHours',
    label: '收件截止前工時',
    kind: 'number',
    default: '6',
    unit: '小時',
    min: 0,
    max: 24,
    hint: '物流收件前能打包的時數，這段包好的單當天出貨。',
  },
  {
    key: 'overtimeHours',
    label: '截止後加班工時',
    kind: 'number',
    default: '2',
    unit: '小時',
    min: 0,
    max: 24,
    hint: '這段包好的單下個出貨日一早出。',
  },
  {
    key: 'workDays',
    label: '每週出貨天數',
    kind: 'integer',
    default: '5',
    unit: '天',
    min: 1,
    max: 7,
    hint: '5 代表週一到週五出貨。',
  },
  {
    key: 'startDay',
    label: '開賣第一天',
    kind: 'select',
    default: '2',
    options: WEEKDAYS.map((d, i) => ({ value: String(i), label: `星期${d}` })),
  },
  { key: 'orders', label: '預估總訂單', kind: 'integer', default: '3000', unit: '單', min: 1 },
  { key: 'days', label: '開賣天數', kind: 'integer', default: '4', unit: '天', min: 1, max: 60 },
  {
    key: 'firstShare',
    label: '第一天進單比例',
    kind: 'percent',
    default: '40',
    unit: '%',
    min: 0,
    max: 100,
  },
  {
    key: 'lastShare',
    label: '最後一天進單比例',
    kind: 'percent',
    default: '20',
    unit: '%',
    min: 0,
    max: 100,
    hint: '中間幾天平分剩下的訂單。',
  },
  {
    key: 'promise',
    label: '承諾出貨天數',
    kind: 'integer',
    default: '3',
    unit: '天',
    min: 0,
    max: 60,
    hint: '下單後幾天內出貨，以日曆天計算，假日也算。',
  },
] as const satisfies readonly FieldSpec[];

interface Plan {
  people: number;
  perHour: number;
  cutoffHours: number;
  overtimeHours: number;
  workDays: number;
  startDay: number;
  arrivals: number[];
}

interface DayRow {
  day: number;
  arrived: number;
  beforeCutoff: number;
  overtime: number;
  backlog: number;
}

interface Simulation {
  maxWait: number;
  maxBacklog: number;
  lastShipDay: number;
  rows: DayRow[];
}

/** Splits total orders over the sale days: first day, last day, the rest evenly. */
export function orderArrivals(total: number, days: number, first: number, last: number): number[] {
  let shares: number[];
  if (days === 1) shares = [1];
  else if (days === 2) shares = [first, 1 - first];
  else {
    if (first + last > 1) throw new InputError('第一天和最後一天的進單比例合計不能超過 100%。');
    const middle = (1 - first - last) / (days - 2);
    shares = Array.from({ length: days }, (_, i) =>
      i === 0 ? first : i === days - 1 ? last : middle,
    );
  }
  const counts = shares.map((s) => Math.round(total * s));
  const diff = total - counts.reduce((a, b) => a + b, 0);
  counts[counts.length - 1]! += diff;
  return counts;
}

/** Day-by-day FIFO simulation; waits are calendar days from order to shipment. */
export function simulateFulfillment(plan: Plan): Simulation {
  const isWorkday = (day: number) => (plan.startDay + day) % 7 < plan.workDays;
  const nextWorkday = (day: number) => {
    let d = day + 1;
    while (!isWorkday(d)) d++;
    return d;
  };
  const cutoffCap = plan.people * plan.perHour * plan.cutoffHours;
  const overtimeCap = plan.people * plan.perHour * plan.overtimeHours;
  const total = plan.arrivals.reduce((a, b) => a + b, 0);
  const queue: { day: number; qty: number }[] = [];
  const rows: DayRow[] = [];
  let maxWait = 0;
  let maxBacklog = 0;
  let lastShipDay = 0;
  let packed = 0;
  const take = (capacity: number, shipDay: number) => {
    let left = capacity;
    let done = 0;
    while (left > 1e-9 && queue.length) {
      const head = queue[0]!;
      const n = Math.min(head.qty, left);
      head.qty -= n;
      left -= n;
      done += n;
      maxWait = Math.max(maxWait, shipDay - head.day);
      lastShipDay = Math.max(lastShipDay, shipDay);
      if (head.qty <= 1e-9) queue.shift();
    }
    packed += done;
    return done;
  };
  for (let day = 0; packed < total - 1e-9 || day < plan.arrivals.length; day++) {
    if (day > 3650) throw new InputError('產能太低，十年內出不完這些訂單。');
    const arrived = plan.arrivals[day] ?? 0;
    if (arrived > 0) queue.push({ day, qty: arrived });
    let beforeCutoff = 0;
    let overtime = 0;
    if (isWorkday(day)) {
      beforeCutoff = take(cutoffCap, day);
      overtime = take(overtimeCap, nextWorkday(day));
    }
    const backlog = queue.reduce((a, b) => a + b.qty, 0);
    maxBacklog = Math.max(maxBacklog, backlog);
    rows.push({ day, arrived, beforeCutoff, overtime, backlog });
  }
  return { maxWait, maxBacklog, lastShipDay, rows };
}

export const fulfillmentCapacity: ToolSpec = {
  id: 'fulfillment-capacity',
  fields: fulfillmentFields,
  compute(values) {
    const num = (key: (typeof fulfillmentFields)[number]['key']) =>
      readNumber(values, fulfillmentFields, key);
    const startDay = Number(readText(values, 'startDay'));
    if (!Number.isInteger(startDay) || startDay < 0 || startDay > 6)
      throw new InputError('請選擇「開賣第一天」。');
    const base = {
      people: num('people'),
      perHour: num('perHour'),
      cutoffHours: num('cutoffHours'),
      overtimeHours: num('overtimeHours'),
      workDays: num('workDays'),
      startDay,
    };
    if (base.perHour === 0) throw new InputError('「每人每小時打包單數」要大於 0。');
    if (base.cutoffHours + base.overtimeHours === 0)
      throw new InputError('收件截止前工時和加班工時至少要有一項大於 0。');
    const orders = num('orders');
    const days = num('days');
    const promise = num('promise');
    const arrivals = orderArrivals(orders, days, num('firstShare'), num('lastShare'));
    const sim = simulateFulfillment({ ...base, arrivals });
    const meets = (s: Simulation) => s.maxWait <= promise;
    const ok = meets(sim);

    // Fewest packers that keep the promise, searching up to four times the current team.
    let needed: number | undefined;
    for (let p = 1; p <= base.people * 4; p++) {
      if (meets(simulateFulfillment({ ...base, people: p, arrivals }))) {
        needed = p;
        break;
      }
    }
    // Calendar waits that no amount of staff can shorten (weekends, overtime-only teams).
    const unlimited = simulateFulfillment({ ...base, people: 1e9, arrivals });
    const structural = !meets(unlimited);

    // Largest order total the current team can take while keeping the promise.
    let capacityOrders: number | undefined;
    if (!structural) {
      const fits = (n: number) =>
        meets(
          simulateFulfillment({
            ...base,
            arrivals: orderArrivals(n, days, num('firstShare'), num('lastShare')),
          }),
        );
      let lo = 0;
      let hi = Math.max(orders, 1);
      while (fits(hi) && hi < orders * 64) hi *= 2;
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        if (fits(mid)) lo = mid;
        else hi = mid;
      }
      capacityOrders = fits(hi) ? hi : lo;
    }

    const dayLabel = (d: number) => `第 ${d + 1} 天（週${WEEKDAYS[(startDay + d) % 7]}）`;
    const dailyCap = base.people * base.perHour * (base.cutoffHours + base.overtimeHours);
    const notes: string[] = [];
    if (ok) notes.push(`最長等待 ${sim.maxWait} 天，守得住 ${promise} 天內出貨的承諾。`);
    else notes.push(`最長等待 ${sim.maxWait} 天，超過承諾的 ${promise} 天。`);
    if (structural)
      notes.push('有些訂單卡在不出貨的日子，加人也縮短不了等待，請延長承諾天數或增加出貨日。');
    else if (!ok && needed !== undefined) notes.push(`打包人數加到 ${needed} 人就守得住承諾。`);
    else if (!ok)
      notes.push(
        `加到 ${base.people * 4} 人仍守不住承諾，建議分批開賣或延長出貨天數，不要只靠加人。`,
      );
    if (!ok && capacityOrders !== undefined && capacityOrders > 0)
      notes.push(
        `照目前人力，這個檔期最多接 ${formatNumber(capacityOrders)} 單，超過的部分可以分批開賣。`,
      );

    return {
      metrics: [
        {
          label: '最長等待',
          value: `${sim.maxWait} 天`,
          tone: ok ? 'good' : 'bad',
          note: `承諾 ${promise} 天內出貨`,
        },
        { label: '單日出貨上限', value: formatNumber(dailyCap, ' 單') },
        {
          label: '當天收件量',
          value: formatNumber(base.people * base.perHour * base.cutoffHours, ' 單'),
          note: '截止前包好、當天出貨',
        },
        { label: '最高積壓', value: formatNumber(Math.round(sim.maxBacklog), ' 單') },
        { label: '全部出完', value: dayLabel(sim.lastShipDay) },
        {
          label: '守住承諾需要',
          value: structural
            ? '加人也守不住'
            : needed !== undefined
              ? `${needed} 人`
              : `超過 ${base.people * 4} 人`,
          tone: ok ? 'good' : 'warn',
        },
      ],
      tables: [
        {
          caption: '逐日出貨模擬',
          headers: ['日期', '進單', '截止前打包', '加班打包', '未打包'],
          rows: sim.rows.map((r) => [
            dayLabel(r.day),
            formatNumber(r.arrived),
            formatNumber(Math.round(r.beforeCutoff)),
            formatNumber(Math.round(r.overtime)),
            formatNumber(Math.round(r.backlog)),
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '每天的訂單先進先出：收件截止前包好的單當天出貨，加班包好的單下個出貨日出貨。',
    '當天進的單當天就能開始打包；出貨日以外的日子不打包也不出貨。',
    '等待天數用日曆天計算，從下單日算到出貨日，假日也算進去。',
    '進單分布假設第一天和最後一天照你填的比例，中間幾天平分剩下的訂單。',
    '需要人數最多找到目前人數的 4 倍；再多通常是場地、包材或物流收件量先卡住。',
  ],
};

// ---------------------------------------------------------------------------
// stock-planner：安全庫存與叫貨量
// ---------------------------------------------------------------------------

const VARIABILITY = { low: 0.2, medium: 0.4, high: 0.6 } as const;
const SERVICE_LEVELS = ['90', '95', '97.5', '99'] as const;

const stockFields = [
  { key: 'daily', label: '日均銷量', kind: 'number', default: '20', unit: '件', min: 0 },
  {
    key: 'variability',
    label: '銷量波動',
    kind: 'select',
    default: 'medium',
    options: [
      { value: 'low', label: '低：每天差不多（係數 0.2）' },
      { value: 'medium', label: '中：常有起伏（係數 0.4）' },
      { value: 'high', label: '高：時多時少（係數 0.6）' },
    ],
    hint: '每日銷量標準差 = 係數 × 日均銷量。',
  },
  {
    key: 'leadTime',
    label: '補貨前置天數',
    kind: 'number',
    default: '14',
    unit: '天',
    min: 0,
    hint: '從下單叫貨到貨品入庫可以賣的天數。',
  },
  {
    key: 'service',
    label: '服務水準',
    kind: 'select',
    default: '95',
    options: SERVICE_LEVELS.map((s) => ({ value: s, label: `${s}%` })),
    hint: '補貨期間不缺貨的機率。',
  },
  {
    key: 'cycle',
    label: '補貨週期',
    kind: 'number',
    default: '30',
    unit: '天',
    min: 0,
    hint: '多久叫一次貨。',
  },
  { key: 'stock', label: '目前庫存', kind: 'number', default: '500', unit: '件', min: 0 },
  {
    key: 'low',
    label: '檔期悲觀銷量',
    kind: 'number',
    default: '300',
    unit: '件',
    min: 0,
  },
  { key: 'likely', label: '檔期最可能銷量', kind: 'number', default: '500', unit: '件', min: 0 },
  { key: 'high', label: '檔期樂觀銷量', kind: 'number', default: '900', unit: '件', min: 0 },
  {
    key: 'margin',
    label: '每件毛利',
    kind: 'money',
    default: '200',
    unit: '元',
    min: 0,
    hint: '少備一件、賣不到損失的錢。',
  },
  {
    key: 'overstock',
    label: '每件壓貨損失',
    kind: 'money',
    default: '80',
    unit: '元',
    min: 0,
    hint: '多備一件、檔期後賣不掉的損失，例如出清折價和倉儲費。',
  },
] as const satisfies readonly FieldSpec[];

export const stockPlanner: ToolSpec = {
  id: 'stock-planner',
  fields: stockFields,
  compute(values) {
    const num = (key: (typeof stockFields)[number]['key']) => readNumber(values, stockFields, key);
    const daily = num('daily');
    const leadTime = num('leadTime');
    const cycle = num('cycle');
    const stock = num('stock');
    const low = num('low');
    const likely = num('likely');
    const high = num('high');
    const margin = num('margin');
    const overstock = num('overstock');
    const variability = readText(values, 'variability') as keyof typeof VARIABILITY;
    const coefficient = VARIABILITY[variability];
    if (coefficient === undefined) throw new InputError('請選擇「銷量波動」。');
    const service = readText(values, 'service');
    if (!(SERVICE_LEVELS as readonly string[]).includes(service))
      throw new InputError('請選擇「服務水準」。');
    if (!(low <= likely && likely <= high))
      throw new InputError('檔期銷量要符合「悲觀 ≤ 最可能 ≤ 樂觀」。');
    if (margin + overstock === 0)
      throw new InputError('「每件毛利」和「每件壓貨損失」不能都是 0。');

    const sigma = coefficient * daily;
    const plan = (level: number) => {
      const z = normalQuantile(level);
      const safety = z * sigma * Math.sqrt(leadTime);
      return { z, safety: ceil(safety), reorder: ceil(daily * leadTime + safety) };
    };
    const current = plan(Number(service) / 100);
    const orderQty = ceil(daily * cycle);

    // Newsvendor with a PERT three-point estimate of event demand.
    const mean = (low + 4 * likely + high) / 6;
    const spread = (high - low) / 6;
    const critical = margin / (margin + overstock);
    let eventQty: number;
    if (spread === 0 || critical === 0 || critical === 1)
      eventQty = critical === 0 ? low : critical === 1 ? high : mean;
    else eventQty = mean + normalQuantile(critical) * spread;
    eventQty = ceil(Math.min(high, Math.max(low, eventQty)));

    const daysLeft = daily > 0 ? (stock - current.reorder) / daily : Infinity;
    const notes: string[] = [
      `庫存剩 ${formatNumber(current.reorder)} 件時叫貨，一次叫 ${formatNumber(orderQty)} 件；其中 ${formatNumber(current.safety)} 件是安全庫存，用來吸收補貨期間的銷量起伏。`,
    ];
    if (daily === 0) notes.push('日均銷量是 0，不需要補貨。');
    else if (stock <= current.reorder) notes.push('目前庫存已經低於再訂購點，現在就要叫貨。');
    else notes.push(`照日均銷量，再過 ${formatNumber(daysLeft)} 天要叫貨。`);
    notes.push(
      critical >= 0.5
        ? `少備的損失比多備大，檔期備貨量 ${formatNumber(eventQty)} 件，比平均預估 ${formatNumber(Math.round(mean))} 件多備一些。`
        : `多備的損失比少備大，檔期備貨量 ${formatNumber(eventQty)} 件，比平均預估 ${formatNumber(Math.round(mean))} 件保守。`,
    );

    const table: ResultTable = {
      caption: '不同服務水準的安全庫存',
      headers: ['服務水準', 'z 值', '安全庫存', '再訂購點'],
      rows: SERVICE_LEVELS.map((s) => {
        const p = plan(Number(s) / 100);
        return [
          `${s}%`,
          p.z.toFixed(2),
          formatNumber(p.safety, ' 件'),
          formatNumber(p.reorder, ' 件'),
        ];
      }),
    };
    return {
      metrics: [
        {
          label: '再訂購點',
          value: formatNumber(current.reorder, ' 件'),
          note: '庫存降到這裡就叫貨',
        },
        { label: '安全庫存', value: formatNumber(current.safety, ' 件') },
        { label: '每次叫貨量', value: formatNumber(orderQty, ' 件'), note: '日均銷量 × 補貨週期' },
        {
          label: '距離叫貨',
          value: daily === 0 ? '—' : daysLeft <= 0 ? '現在' : formatNumber(daysLeft, ' 天'),
          ...(daily > 0 && daysLeft <= 0 ? { tone: 'bad' as const } : {}),
        },
        {
          label: '檔期備貨量',
          value: formatNumber(eventQty, ' 件'),
          note: `關鍵比率 ${formatPercent(critical)}`,
        },
      ],
      tables: [table],
      notes,
    };
  },
  limits: [
    '安全庫存 = z × 每日銷量標準差 × √補貨前置天數；再訂購點 = 日均銷量 × 補貨前置天數 + 安全庫存，結果無條件進位。',
    '假設每日銷量常態分布、前置天數固定；波動係數低、中、高分別是 0.2、0.4、0.6。',
    '每次叫貨量用日均銷量 × 補貨週期，沒有考慮最低訂購量和數量折扣。',
    '檔期備貨量用三點估計（平均 =（悲觀 + 4 × 最可能 + 樂觀）÷ 6，標準差 =（樂觀 − 悲觀）÷ 6）和報童模型，關鍵比率 = 毛利 ÷（毛利 + 壓貨損失），結果限制在悲觀和樂觀銷量之間。',
  ],
};

export const tools: readonly ToolSpec[] = [
  landedCost,
  crossBorderProfit,
  shippingCompare,
  fulfillmentCapacity,
  stockPlanner,
];
