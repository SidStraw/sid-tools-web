import {
  formatMoney,
  formatNumber,
  formatPercent,
  InputError,
  readNumber,
  readText,
  type FieldSpec,
  type ResultTable,
  type Tone,
  type ToolSpec,
} from '../format';
import {
  capRows,
  charCount,
  median,
  parseCell,
  parseRows,
  parseTable,
  splitList,
  sum,
} from './shared';

/** Words that describe a sale rather than the product; titles should not lean on them. */
export const promoWords = [
  '特價',
  '熱銷',
  '爆款',
  '限時',
  '秒殺',
  '免運',
  '現貨',
  '最便宜',
  '全網最低',
  '下殺',
  '破盤',
  '出清',
  '第一',
  '必買',
] as const;

const specPattern =
  /\d+(?:\.\d+)?\s*(?:ml|l|g|kg|mg|cm|mm|m|w|mah|gb|tb|吋|寸|入|件|組|包|盒|瓶|片|顆|坪|人份|公升|毫升|公克|公斤|公分)(?![a-z])/i;

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, '');

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let at = haystack.indexOf(needle);
  while (at >= 0) {
    count++;
    at = haystack.indexOf(needle, at + needle.length);
  }
  return count;
}

interface RuleScore {
  rule: string;
  max: number;
  /** undefined means the rule was skipped and does not count toward the total. */
  points: number | undefined;
  reason: string;
}

function scoreTable(caption: string, scores: readonly RuleScore[]): ResultTable {
  return {
    caption,
    headers: ['項目', '規則', '得分', '理由'],
    rows: scores.map((s) => [
      s.rule.split('｜')[0]!,
      s.rule.split('｜')[1] ?? '',
      s.points === undefined ? '不計分' : `${s.points} / ${s.max}`,
      s.reason,
    ]),
  };
}

function totalScore(scores: readonly RuleScore[]): number {
  const counted = scores.filter((s) => s.points !== undefined);
  const max = sum(counted.map((s) => s.max));
  return max === 0 ? 0 : Math.round((sum(counted.map((s) => s.points!)) / max) * 100);
}

const scoreTone = (score: number): Tone => (score >= 80 ? 'good' : score >= 60 ? 'warn' : 'bad');

// ---------- 商品標題評分 ----------

const titleFields = [
  {
    key: 'title',
    label: '商品標題',
    kind: 'text',
    default: '山嵐 SL-200 保溫瓶 500ml 316 不鏽鋼 真空雙層 辦公通勤',
    wide: true,
  },
  {
    key: 'keywords',
    label: '目標關鍵字',
    kind: 'text',
    default: '保溫瓶、316 不鏽鋼、500ml',
    hint: '用頓號或逗號分隔。',
    wide: true,
  },
  { key: 'brand', label: '品牌詞', kind: 'text', default: '山嵐', hint: '沒有品牌就留空。' },
  {
    key: 'minLength',
    label: '標題字數下限',
    kind: 'integer',
    default: '20',
    unit: '字',
    min: 1,
    max: 500,
  },
  {
    key: 'maxLength',
    label: '標題字數上限',
    kind: 'integer',
    default: '60',
    unit: '字',
    min: 1,
    max: 500,
    hint: '依你上架平台的規定填寫。',
  },
] as const satisfies readonly FieldSpec[];

export const titleScore: ToolSpec = {
  id: 'title-score',
  fields: titleFields,
  compute(values) {
    const title = readText(values, 'title');
    if (!title) throw new InputError('請填寫「商品標題」。');
    const keywords = splitList(readText(values, 'keywords'));
    if (keywords.length === 0) throw new InputError('請至少填一個「目標關鍵字」。');
    const brand = readText(values, 'brand');
    const minLength = readNumber(values, titleFields, 'minLength');
    const maxLength = readNumber(values, titleFields, 'maxLength');
    if (minLength > maxLength) throw new InputError('「標題字數下限」不能大於上限。');

    const flat = normalize(title);
    const length = charCount(title);
    const hits = keywords.map((k) => ({ keyword: k, count: countOccurrences(flat, normalize(k)) }));
    const covered = hits.filter((h) => h.count > 0);

    const keywordPoints = Math.round((covered.length / keywords.length) * 20);
    const lengthPoints =
      length > maxLength ? 0 : length >= minLength ? 20 : Math.round((length / minLength) * 20);
    const brandAt = brand ? title.toLowerCase().indexOf(brand.toLowerCase()) : -1;
    const brandPoints = !brand ? undefined : brandAt < 0 ? 0 : brandAt < 10 ? 20 : 10;
    const hasSpec = specPattern.test(title);
    const promos = promoWords.filter((w) => title.includes(w));
    const stuffed = hits.filter((h) => h.count >= 3).map((h) => h.keyword);
    const violations = promos.length + stuffed.length;
    const cleanPoints = Math.max(0, 20 - violations * 10);

    const scores: RuleScore[] = [
      {
        rule: '關鍵字覆蓋｜每個目標關鍵字都出現在標題',
        max: 20,
        points: keywordPoints,
        reason: `${keywords.length} 個關鍵字出現 ${covered.length} 個${
          covered.length < keywords.length
            ? `，缺少：${hits
                .filter((h) => h.count === 0)
                .map((h) => h.keyword)
                .join('、')}`
            : ''
        }。`,
      },
      {
        rule: `標題長度｜介於 ${minLength}–${maxLength} 字`,
        max: 20,
        points: lengthPoints,
        reason:
          length > maxLength
            ? `${length} 字，超過上限 ${length - maxLength} 字。`
            : length < minLength
              ? `${length} 字，比下限少 ${minLength - length} 字。`
              : `${length} 字。`,
      },
      {
        rule: '品牌詞位置｜品牌詞出現在前 10 個字',
        max: 20,
        points: brandPoints,
        reason: !brand
          ? '沒有填品牌詞，這項不計分。'
          : brandAt < 0
            ? '標題裡沒有品牌詞。'
            : brandAt < 10
              ? `品牌詞從第 ${brandAt + 1} 個字開始。`
              : `品牌詞從第 ${brandAt + 1} 個字才出現，得一半分數。`,
      },
      {
        rule: '規格資訊｜含有數字加單位，例如 500ml、2 入',
        max: 20,
        points: hasSpec ? 20 : 0,
        reason: hasSpec ? `找到「${specPattern.exec(title)![0]}」。` : '沒有找到數字加單位的規格。',
      },
      {
        rule: '沒有促銷字與重複堆疊｜每個促銷字或重複 3 次以上的關鍵字扣 10 分',
        max: 20,
        points: cleanPoints,
        reason:
          violations === 0
            ? '沒有促銷字，也沒有重複堆疊。'
            : [
                promos.length ? `促銷字：${promos.join('、')}` : '',
                stuffed.length ? `重複堆疊：${stuffed.join('、')}` : '',
              ]
                .filter(Boolean)
                .join('；') + '。',
      },
    ];
    const score = totalScore(scores);
    const notes: string[] = [];
    if (covered.length < keywords.length) notes.push('把缺少的關鍵字放進標題，優先放在前半段。');
    if (length > maxLength) notes.push(`刪掉 ${length - maxLength} 個字，先刪促銷字和重複的詞。`);
    if (brand && (brandAt < 0 || brandAt >= 10)) notes.push('把品牌詞移到標題開頭。');
    if (!hasSpec) notes.push('補上容量、尺寸或入數等規格。');
    if (promos.length) notes.push('促銷資訊改放在商品描述或活動標籤，標題只寫商品本身。');
    return {
      metrics: [
        { label: '標題分數', value: `${score} 分`, tone: scoreTone(score), note: '滿分 100' },
        {
          label: '標題字數',
          value: `${length} 字`,
          ...(length > maxLength ? { tone: 'bad' as const } : {}),
        },
        { label: '關鍵字覆蓋', value: `${covered.length} / ${keywords.length}` },
      ],
      tables: [
        scoreTable('逐項評分', scores),
        {
          caption: '關鍵字出現次數',
          headers: ['關鍵字', '出現次數'],
          rows: hits.map((h) => [h.keyword, `${h.count} 次`]),
        },
      ],
      notes,
    };
  },
  limits: [
    '分數是本站自訂的規則加總，不代表平台的搜尋排名。沒有填品牌詞時，總分用其他四項換算成 100 分。',
    '80 分以上標綠色，60–79 分標黃色，60 分以下標紅色。',
    '字數每個中文字、英文字母、數字和空格都算 1 字。各平台計算方式可能不同，請以後台顯示為準。',
    '關鍵字比對忽略英文大小寫和空格。',
  ],
};

// ---------- 商品結構化資料 ----------

const availability = {
  InStock: '有現貨',
  OutOfStock: '缺貨',
  PreOrder: '預購',
} as const;

const schemaFields = [
  { key: 'brand', label: '品牌', kind: 'text', default: '山嵐' },
  { key: 'name', label: '商品名稱', kind: 'text', default: '真空保溫瓶' },
  { key: 'model', label: '型號', kind: 'text', default: 'SL-200' },
  { key: 'spec', label: '規格', kind: 'text', default: '500ml 316 不鏽鋼' },
  { key: 'usage', label: '用途', kind: 'text', default: '辦公通勤' },
  { key: 'price', label: '售價', kind: 'money', default: '890', unit: '元', min: 0 },
  {
    key: 'availability',
    label: '庫存狀態',
    kind: 'select',
    default: 'InStock',
    options: Object.entries(availability).map(([value, label]) => ({ value, label })),
  },
  {
    key: 'url',
    label: '商品頁網址',
    kind: 'text',
    default: 'https://shop.example.com/products/sl-200',
    wide: true,
  },
  {
    key: 'image',
    label: '商品圖片網址',
    kind: 'text',
    default: 'https://shop.example.com/images/sl-200.jpg',
    wide: true,
  },
  {
    key: 'description',
    label: '商品說明',
    kind: 'textarea',
    default: '雙層真空結構，保溫 12 小時。瓶口可單手開關，適合放進背包側袋。',
    rows: 3,
  },
] as const satisfies readonly FieldSpec[];

const isHttpsUrl = (text: string) => /^https:\/\/[^\s/]+\.[^\s]+$/i.test(text);

export const productSchema: ToolSpec = {
  id: 'product-schema',
  fields: schemaFields,
  compute(values) {
    const brand = readText(values, 'brand');
    const name = readText(values, 'name');
    const model = readText(values, 'model');
    const spec = readText(values, 'spec');
    const usage = readText(values, 'usage');
    const url = readText(values, 'url');
    const image = readText(values, 'image');
    const description = readText(values, 'description');
    const stock = readText(values, 'availability') as keyof typeof availability;
    if (!name) throw new InputError('請填寫「商品名稱」。');
    if (!(stock in availability)) throw new InputError('請選擇「庫存狀態」。');
    const price = readNumber(values, schemaFields, 'price');

    const join = (...parts: string[]) => parts.filter(Boolean).join(' ');
    const titles = [
      ['品牌＋名稱＋型號＋規格＋用途', join(brand, name, model, spec, usage)],
      ['用途＋名稱＋品牌＋型號＋規格', join(usage, name, brand, model, spec)],
      ['品牌＋型號＋名稱＋規格', join(brand, model, name, spec)],
    ] as const;
    const metaDescription = [join(brand, name, model), spec, description]
      .filter(Boolean)
      .join('，');

    const jsonLd: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: titles[0][1],
      ...(image ? { image: [image] } : {}),
      ...(description ? { description } : {}),
      ...(model ? { sku: model } : {}),
      ...(brand ? { brand: { '@type': 'Brand', name: brand } } : {}),
      offers: {
        '@type': 'Offer',
        ...(url ? { url } : {}),
        priceCurrency: 'TWD',
        price: String(price),
        availability: `https://schema.org/${stock}`,
      },
    };
    const promos = promoWords.filter((w) => `${name}${spec}${usage}`.includes(w));
    const checks: [string, boolean, string][] = [
      ['有品牌', Boolean(brand), brand ? `品牌：${brand}` : '沒有填品牌，Brand 屬性會省略。'],
      ['有型號', Boolean(model), model ? `型號會寫成 sku：${model}` : '沒有填型號，sku 會省略。'],
      [
        '規格含數字加單位',
        specPattern.test(spec),
        specPattern.test(spec) ? `規格：${spec}` : '規格沒有數字加單位，例如 500ml。',
      ],
      ['有用途', Boolean(usage), usage ? `用途：${usage}` : '沒有填用途。'],
      [
        '名稱沒有促銷字',
        promos.length === 0,
        promos.length ? `找到：${promos.join('、')}` : '沒有促銷字。',
      ],
      [
        '商品頁網址是完整 https 網址',
        isHttpsUrl(url),
        isHttpsUrl(url) ? '可以寫進 offers.url。' : '請填以 https:// 開頭的完整網址。',
      ],
      [
        '圖片網址是完整 https 網址',
        isHttpsUrl(image),
        isHttpsUrl(image) ? '可以寫進 image。' : '請填以 https:// 開頭的完整圖片網址。',
      ],
      [
        '售價大於 0',
        price > 0,
        price > 0 ? formatMoney(price) : '售價是 0，Google 可能不顯示價格。',
      ],
    ];
    const passed = checks.filter(([, ok]) => ok).length;
    return {
      metrics: [
        {
          label: '建議標題',
          value: titles[0][1],
        },
        {
          label: '檢查通過',
          value: `${passed} / ${checks.length}`,
          tone: passed === checks.length ? 'good' : 'warn',
        },
        { label: '說明字數', value: `${charCount(metaDescription)} 字` },
      ],
      tables: [
        {
          caption: '標題版本',
          headers: ['組合方式', '標題', '字數'],
          rows: titles.map(([order, text]) => [order, text, `${charCount(text)} 字`]),
        },
        {
          caption: '逐項檢查',
          headers: ['項目', '結果', '理由'],
          rows: checks.map(([item, ok, reason]) => [item, ok ? '符合' : '不符合', reason]),
        },
      ],
      code: [
        { label: 'meta description', text: metaDescription },
        {
          label: 'Product 結構化資料（JSON-LD）',
          text: JSON.stringify(jsonLd, null, 2),
          filename: 'product-schema.json',
        },
      ],
    };
  },
  limits: [
    '標題版本只是把你填的欄位換順序排列，不會改寫用字。',
    'JSON-LD 放進商品頁的 <script type="application/ld+json">。上線後用 Google 的複合式搜尋結果測試確認。',
    '結構化資料讓搜尋引擎讀懂商品資訊，不保證一定出現複合式搜尋結果。',
  ],
  sources: [
    {
      label: 'Google 搜尋中心：產品結構化資料',
      url: 'https://developers.google.com/search/docs/appearance/structured-data/product-snippet',
      checked: '2026-12-20',
    },
  ],
};

// ---------- 商品上架資料檢查 ----------

const listingFields = [
  {
    key: 'data',
    label: '上架資料',
    kind: 'textarea',
    default: [
      '商品編號,商品名稱,售價,原價,圖片數,規格',
      'A001,山嵐 真空保溫瓶 500ml 316 不鏽鋼 辦公通勤,890,1090,6,黑/白/綠',
      'A002,山嵐 真空保溫瓶 750ml 316 不鏽鋼 戶外登山,990,1190,5,黑/白',
      'A003,保溫杯,0,690,0,紅、藍',
      'A001,山嵐 隨行杯 350ml,590,490,4,黑/白',
      'A005,山嵐 兒童水壺 400ml 吸管款 幼兒園,650,750,3,粉/藍',
      'A006,山嵐 燜燒罐 600ml 304 不鏽鋼 上班族午餐,12000,1290,4,米/灰',
    ].join('\n'),
    rows: 8,
    hint: '第一列是欄位名稱：商品編號、商品名稱、售價、原價、圖片數、規格。',
  },
  {
    key: 'titleMin',
    label: '標題字數下限',
    kind: 'integer',
    default: '10',
    unit: '字',
    min: 0,
    max: 500,
  },
  {
    key: 'titleMax',
    label: '標題字數上限',
    kind: 'integer',
    default: '60',
    unit: '字',
    min: 1,
    max: 500,
  },
  {
    key: 'imageMin',
    label: '圖片張數下限',
    kind: 'integer',
    default: '1',
    unit: '張',
    min: 0,
    max: 100,
  },
  {
    key: 'imageMax',
    label: '圖片張數上限',
    kind: 'integer',
    default: '9',
    unit: '張',
    min: 1,
    max: 100,
  },
  {
    key: 'priceMax',
    label: '售價上限',
    kind: 'money',
    default: '0',
    unit: '元',
    min: 0,
    hint: '填 0 表示不檢查。',
  },
  {
    key: 'outlier',
    label: '售價離群倍數',
    kind: 'number',
    default: '10',
    unit: '倍',
    min: 2,
    max: 1000,
    hint: '售價和整份清單中位數差超過這個倍數就提醒。',
  },
] as const satisfies readonly FieldSpec[];

const listingColumns = [
  {
    key: 'sku',
    label: '商品編號',
    aliases: ['商品編號', '編號', 'sku', '商品貨號', '貨號'],
    required: true,
  },
  {
    key: 'title',
    label: '商品名稱',
    aliases: ['商品名稱', '名稱', '標題', '品名', 'title', 'name'],
    required: true,
  },
  { key: 'price', label: '售價', aliases: ['售價', '價格', 'price', '特價'], required: true },
  { key: 'listPrice', label: '原價', aliases: ['原價', '定價', '市價', 'listprice'] },
  { key: 'images', label: '圖片數', aliases: ['圖片數', '圖片張數', '圖片', 'images'] },
  { key: 'variant', label: '規格', aliases: ['規格', '選項', 'variant', '款式'] },
] as const;

const variantSeparators = ['/', '、', ',', ';', '|', '／', '，'] as const;

export const listingCheck: ToolSpec = {
  id: 'listing-check',
  fields: listingFields,
  compute(values) {
    const titleMin = readNumber(values, listingFields, 'titleMin');
    const titleMax = readNumber(values, listingFields, 'titleMax');
    const imageMin = readNumber(values, listingFields, 'imageMin');
    const imageMax = readNumber(values, listingFields, 'imageMax');
    const priceMax = readNumber(values, listingFields, 'priceMax');
    const outlier = readNumber(values, listingFields, 'outlier');
    if (titleMin > titleMax) throw new InputError('「標題字數下限」不能大於上限。');
    if (imageMin > imageMax) throw new InputError('「圖片張數下限」不能大於上限。');
    const rows = parseTable(readText(values, 'data'), listingColumns, '上架資料');

    type Issue = { line: number; column: string; rule: string; problem: string; fix: string };
    const issues: Issue[] = [];
    const add = (issue: Issue) => issues.push(issue);
    const toNumber = (text: string) => {
      const n = Number(text.replace(/NT\$|\$|元|,|\s/g, ''));
      return text.trim() === '' || !Number.isFinite(n) ? undefined : n;
    };
    const prices = rows.map((r) => toNumber(r.get('price')));
    const validPrices = prices.filter((p): p is number => p !== undefined && p > 0);
    const mid = validPrices.length >= 5 ? median(validPrices) : undefined;
    const skuSeen = new Map<string, number>();
    const titleSeen = new Map<string, number>();
    const separatorOf = (variant: string) => variantSeparators.find((s) => variant.includes(s));
    const separators = rows.map((r) => separatorOf(r.get('variant'))).filter(Boolean) as string[];
    const counts = new Map<string, number>();
    for (const s of separators) counts.set(s, (counts.get(s) ?? 0) + 1);
    const mainSeparator = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];

    rows.forEach((row, i) => {
      const sku = row.get('sku');
      const title = row.get('title');
      const price = prices[i];
      if (!sku)
        add({
          line: row.line,
          column: '商品編號',
          rule: '必填',
          problem: '空白',
          fix: '補上商品編號。',
        });
      else if (skuSeen.has(sku))
        add({
          line: row.line,
          column: '商品編號',
          rule: '重複',
          problem: `和第 ${skuSeen.get(sku)} 行重複`,
          fix: '每個商品用不同的編號。',
        });
      else skuSeen.set(sku, row.line);
      if (!title)
        add({
          line: row.line,
          column: '商品名稱',
          rule: '必填',
          problem: '空白',
          fix: '補上商品名稱。',
        });
      else {
        const length = charCount(title);
        if (length > titleMax)
          add({
            line: row.line,
            column: '商品名稱',
            rule: '標題字數',
            problem: `${length} 字，超過上限 ${titleMax} 字`,
            fix: `刪掉 ${length - titleMax} 個字。`,
          });
        else if (length < titleMin)
          add({
            line: row.line,
            column: '商品名稱',
            rule: '標題字數',
            problem: `${length} 字，少於下限 ${titleMin} 字`,
            fix: '補上品牌、規格或用途。',
          });
        const key = normalize(title);
        if (titleSeen.has(key))
          add({
            line: row.line,
            column: '商品名稱',
            rule: '重複',
            problem: `和第 ${titleSeen.get(key)} 行相同`,
            fix: '寫出商品之間的差異，例如容量或顏色。',
          });
        else titleSeen.set(key, row.line);
      }
      if (price === undefined)
        add({
          line: row.line,
          column: '售價',
          rule: '必填',
          problem: '空白或不是數字',
          fix: '填入數字售價。',
        });
      else {
        if (price <= 0)
          add({
            line: row.line,
            column: '售價',
            rule: '售價',
            problem: '售價是 0',
            fix: '確認售價。',
          });
        const listPrice = toNumber(row.get('listPrice'));
        if (listPrice !== undefined && price > listPrice)
          add({
            line: row.line,
            column: '售價',
            rule: '高於原價',
            problem: `售價 ${formatNumber(price)} 高於原價 ${formatNumber(listPrice)}`,
            fix: '確認售價和原價有沒有填反。',
          });
        if (priceMax > 0 && price > priceMax)
          add({
            line: row.line,
            column: '售價',
            rule: '售價上限',
            problem: `超過上限 ${formatNumber(priceMax)} 元`,
            fix: '確認售價，或依平台規定調整。',
          });
        if (mid !== undefined && price > 0 && (price > mid * outlier || price < mid / outlier))
          add({
            line: row.line,
            column: '售價',
            rule: '售價離群',
            problem: `和中位數 ${formatNumber(mid)} 元差超過 ${outlier} 倍`,
            fix: '確認是不是多打或少打一位數。',
          });
      }
      const imagesText = row.get('images');
      const images = toNumber(imagesText);
      if (imagesText !== '' || listingHas(rows, 'images')) {
        if (images === undefined)
          add({
            line: row.line,
            column: '圖片數',
            rule: '必填',
            problem: '空白或不是數字',
            fix: '填入圖片張數。',
          });
        else if (images < imageMin)
          add({
            line: row.line,
            column: '圖片數',
            rule: '圖片張數',
            problem: `${images} 張，少於 ${imageMin} 張`,
            fix: `再補 ${imageMin - images} 張圖。`,
          });
        else if (images > imageMax)
          add({
            line: row.line,
            column: '圖片數',
            rule: '圖片張數',
            problem: `${images} 張，超過 ${imageMax} 張`,
            fix: `刪掉 ${images - imageMax} 張圖。`,
          });
      }
      const variant = row.get('variant');
      const separator = separatorOf(variant);
      if (variant && mainSeparator && separator && separator !== mainSeparator)
        add({
          line: row.line,
          column: '規格',
          rule: '規格寫法',
          problem: `用「${separator}」分隔，多數商品用「${mainSeparator}」`,
          fix: `統一改用「${mainSeparator}」。`,
        });
      if (/[Ａ-Ｚａ-ｚ０-９]/.test(variant))
        add({
          line: row.line,
          column: '規格',
          rule: '規格寫法',
          problem: '含有全形英數字',
          fix: '改成半形英數字。',
        });
    });

    const ruleNames = [
      '必填',
      '標題字數',
      '重複',
      '售價',
      '高於原價',
      '售價上限',
      '售價離群',
      '圖片張數',
      '規格寫法',
    ];
    const ruleText: Record<string, string> = {
      必填: '商品編號、商品名稱、售價、圖片數不能空白',
      標題字數: `介於 ${titleMin}–${titleMax} 字`,
      重複: '商品編號和商品名稱不重複',
      售價: '售價大於 0',
      高於原價: '有原價時，售價不高於原價',
      售價上限: priceMax > 0 ? `不超過 ${formatNumber(priceMax)} 元` : '未設定，不檢查',
      售價離群:
        mid === undefined
          ? '有效售價少於 5 筆，不檢查'
          : `在中位數 ${formatNumber(mid)} 元的 ${outlier} 倍以內`,
      圖片張數: `介於 ${imageMin}–${imageMax} 張`,
      規格寫法: '分隔符號一致，不用全形英數字',
    };
    const flagged = new Set(issues.map((i) => i.line)).size;
    const { rows: shown, cut } = capRows(issues);
    return {
      metrics: [
        { label: '問題數', value: `${issues.length} 個`, tone: issues.length ? 'bad' : 'good' },
        { label: '商品數', value: `${rows.length} 筆` },
        { label: '有問題的商品', value: `${flagged} 筆` },
      ],
      tables: [
        {
          caption: '問題清單',
          headers: ['行', '欄位', '問題', '怎麼修'],
          rows: shown.map((i) => [String(i.line), i.column, i.problem, i.fix]),
        },
        {
          caption: '檢查規則',
          headers: ['規則', '條件', '命中'],
          rows: ruleNames.map((r) => [
            r,
            ruleText[r]!,
            `${issues.filter((i) => i.rule === r).length} 個`,
          ]),
        },
      ],
      notes: [
        ...(issues.length === 0 ? ['所有商品都通過檢查。'] : []),
        ...(cut ? [`問題太多，只列出前 ${shown.length} 個，另有 ${cut} 個沒有列出。`] : []),
      ],
    };
  },
  limits: [
    '標題字數、圖片張數和售價上限的預設值是範例，請依你上架平台的後台規定修改。各平台規定會變動。',
    '行號是貼上文字的第幾行，第 1 行是欄位名稱。',
    '圖片只檢查張數。圖片尺寸和檔案大小請用圖片壓縮工具處理。',
  ],
};

function listingHas(rows: ReturnType<typeof parseTable>, key: string): boolean {
  return rows.some((r) => r.get(key) !== '');
}

// ---------- 安全庫存與再訂購點 ----------

const reorderFields = [
  {
    key: 'data',
    label: '商品資料',
    kind: 'textarea',
    default: [
      '商品,日均銷量,補貨天數,現有庫存,單價',
      '保溫瓶 500ml,12,14,150,890',
      '保溫瓶 750ml,6,14,200,990',
      '隨行杯,20,7,90,590',
      '燜燒罐,3,21,40,1290',
      '杯刷,8,10,300,120',
    ].join('\n'),
    rows: 7,
    hint: '第一列是欄位名稱：商品、日均銷量、補貨天數、現有庫存、單價。',
  },
  {
    key: 'safetyDays',
    label: '安全庫存天數',
    kind: 'integer',
    default: '7',
    unit: '天',
    min: 0,
    max: 365,
    hint: '銷量波動越大、供應商越不穩，天數越長。',
  },
  {
    key: 'coverDays',
    label: '每次訂貨涵蓋天數',
    kind: 'integer',
    default: '30',
    unit: '天',
    min: 1,
    max: 365,
  },
  {
    key: 'aShare',
    label: 'A 類營收占比',
    kind: 'percent',
    default: '80',
    unit: '%',
    min: 1,
    max: 99,
  },
  {
    key: 'bShare',
    label: 'A＋B 類營收占比',
    kind: 'percent',
    default: '95',
    unit: '%',
    min: 1,
    max: 100,
  },
] as const satisfies readonly FieldSpec[];

const reorderColumns = [
  {
    key: 'name',
    label: '商品',
    aliases: ['商品', '商品名稱', '品名', 'sku', 'name'],
    required: true,
  },
  {
    key: 'daily',
    label: '日均銷量',
    aliases: ['日均銷量', '日銷量', '平均日銷量', 'daily'],
    required: true,
  },
  {
    key: 'lead',
    label: '補貨天數',
    aliases: ['補貨天數', '前置天數', '交期', 'leadtime'],
    required: true,
  },
  { key: 'stock', label: '現有庫存', aliases: ['現有庫存', '庫存', 'stock'], required: true },
  { key: 'price', label: '單價', aliases: ['單價', '售價', 'price'] },
] as const;

export const reorderPoint: ToolSpec = {
  id: 'reorder-point',
  fields: reorderFields,
  compute(values) {
    const safetyDays = readNumber(values, reorderFields, 'safetyDays');
    const coverDays = readNumber(values, reorderFields, 'coverDays');
    const aShare = readNumber(values, reorderFields, 'aShare');
    const bShare = readNumber(values, reorderFields, 'bShare');
    if (aShare >= bShare) throw new InputError('「A＋B 類營收占比」要大於「A 類營收占比」。');
    const items = parseTable(readText(values, 'data'), reorderColumns, '商品資料').map((r) => {
      const daily = parseCell(r.get('daily'), '日均銷量', r.line);
      const lead = parseCell(r.get('lead'), '補貨天數', r.line);
      const stock = parseCell(r.get('stock'), '現有庫存', r.line);
      const price = parseCell(r.get('price'), '單價', r.line, true);
      const safety = daily * safetyDays;
      const rop = daily * lead + safety;
      const status = stock <= safety ? '立即補貨' : stock <= rop ? '該下單' : '充足';
      const order = status === '充足' ? 0 : Math.ceil(rop + daily * coverDays - stock);
      return {
        name: r.get('name') || `第 ${r.line} 行`,
        daily,
        lead,
        stock,
        safety,
        rop,
        status,
        order,
        daysLeft: daily > 0 ? stock / daily : Infinity,
        revenue: daily * 30 * price,
        abc: '—',
      };
    });
    const totalRevenue = sum(items.map((i) => i.revenue));
    if (totalRevenue > 0) {
      let cumulative = 0;
      for (const item of [...items].sort((a, b) => b.revenue - a.revenue)) {
        const before = cumulative / totalRevenue;
        item.abc = before < aShare ? 'A' : before < bShare ? 'B' : 'C';
        cumulative += item.revenue;
      }
    }
    const urgent = items.filter((i) => i.status === '立即補貨');
    const due = items.filter((i) => i.status !== '充足');
    return {
      metrics: [
        { label: '需要補貨', value: `${due.length} 項`, tone: due.length ? 'warn' : 'good' },
        { label: '立即補貨', value: `${urgent.length} 項`, tone: urgent.length ? 'bad' : 'good' },
        {
          label: 'A 類商品',
          value: totalRevenue > 0 ? `${items.filter((i) => i.abc === 'A').length} 項` : '—',
          ...(totalRevenue > 0 ? {} : { note: '沒有單價，無法分類' }),
        },
      ],
      tables: [
        {
          caption: '補貨建議',
          headers: [
            '商品',
            '安全庫存',
            '再訂購點',
            '現有庫存',
            '可賣天數',
            '狀態',
            '建議訂購量',
            'ABC',
          ],
          rows: items.map((i) => [
            i.name,
            formatNumber(Math.ceil(i.safety)),
            formatNumber(Math.ceil(i.rop)),
            formatNumber(i.stock),
            Number.isFinite(i.daysLeft) ? `${formatNumber(Math.floor(i.daysLeft))} 天` : '沒有銷量',
            i.status,
            i.order ? formatNumber(i.order) : '—',
            i.abc,
          ]),
        },
        {
          caption: '規則',
          headers: ['項目', '公式'],
          rows: [
            ['安全庫存', `日均銷量 × ${safetyDays} 天`],
            ['再訂購點', '日均銷量 × 補貨天數 ＋ 安全庫存'],
            ['狀態', '庫存 ≤ 安全庫存為立即補貨；≤ 再訂購點為該下單'],
            ['建議訂購量', `再訂購點 ＋ 日均銷量 × ${coverDays} 天 − 現有庫存`],
            [
              'ABC 分類',
              `月營收由高到低累加，累加前未滿 ${formatPercent(aShare, 0)} 為 A，未滿 ${formatPercent(bShare, 0)} 為 B，其餘為 C`,
            ],
          ],
        },
      ],
      notes: urgent.map(
        (i) =>
          `${i.name} 的庫存只夠 ${formatNumber(Math.floor(i.daysLeft))} 天，比補貨天數 ${i.lead} 天短或接近，請立即下單。`,
      ),
    };
  },
  limits: [
    '日均銷量用你填的數字，沒有預測季節性和檔期。大促前請先把日均銷量乘上檔期倍數再算。',
    '安全庫存用「日均銷量 × 安全天數」估算，沒有用銷量標準差。',
    '月營收用日均銷量 × 30 × 單價估算；沒有單價時不做 ABC 分類。',
  ],
};

// ---------- 商品生命週期 ----------

const stageFields = [
  {
    key: 'data',
    label: '每月銷量',
    kind: 'textarea',
    default: [
      '月份,銷量',
      '2026-05,820',
      '2026-06,790',
      '2026-07,760',
      '2026-08,640',
      '2026-09,600',
      '2026-10,520',
    ].join('\n'),
    rows: 7,
    hint: '第一列是欄位名稱，由舊到新排列，至少 2 個月。',
  },
  { key: 'stock', label: '現有庫存', kind: 'integer', default: '2400', unit: '件', min: 0 },
  { key: 'margin', label: '毛利率', kind: 'percent', default: '45', unit: '%', min: 0, max: 100 },
  {
    key: 'growth',
    label: '成長門檻',
    kind: 'percent',
    default: '15',
    unit: '%',
    min: 0,
    max: 1000,
  },
  {
    key: 'decline',
    label: '衰退門檻',
    kind: 'percent',
    default: '10',
    unit: '%',
    min: 0,
    max: 100,
  },
  {
    key: 'introMonths',
    label: '導入期月數',
    kind: 'integer',
    default: '3',
    unit: '個月',
    min: 0,
    max: 24,
  },
  {
    key: 'overstock',
    label: '庫存過多天數',
    kind: 'integer',
    default: '90',
    unit: '天',
    min: 1,
    max: 3650,
  },
] as const satisfies readonly FieldSpec[];

const stageActions: Record<string, string> = {
  導入期: '先累積評價與回購資料，用試用價或小量廣告測試受眾，不急著大量備貨。',
  成長期: '維持售價，增加廣告與通路曝光，確認補貨跟得上。',
  成熟期: '用組合包、加購和會員活動維持銷量，控制廣告成本。',
  衰退期: '停止追加進貨，分階段降價消化庫存，準備替代商品。',
};

export const productStage: ToolSpec = {
  id: 'product-stage',
  fields: stageFields,
  compute(values) {
    const stock = readNumber(values, stageFields, 'stock');
    const margin = readNumber(values, stageFields, 'margin');
    const growthLine = readNumber(values, stageFields, 'growth');
    const declineLine = readNumber(values, stageFields, 'decline');
    const introMonths = readNumber(values, stageFields, 'introMonths');
    const overstock = readNumber(values, stageFields, 'overstock');
    const rows = parseRows(readText(values, 'data'));
    const dataRows =
      rows.length && Number.isNaN(Number(rows[0]!.cells[1]?.replace(/,/g, '')))
        ? rows.slice(1)
        : rows;
    const sales = dataRows.map((r) => ({
      month: r.cells[0] ?? '',
      qty: parseCell(r.cells[1] ?? '', '銷量', r.line),
    }));
    if (sales.length < 2) throw new InputError('「每月銷量」至少要有 2 個月。');
    const n = sales.length;
    const window = Math.min(3, Math.floor(n / 2));
    const recent = sales.slice(-window).map((s) => s.qty);
    const previous = sales.slice(-window * 2, -window).map((s) => s.qty);
    const recentAvg = sum(recent) / window;
    const previousAvg = sum(previous) / window;
    const growth =
      previousAvg > 0
        ? Math.round((recentAvg / previousAvg - 1) * 1e9) / 1e9
        : recentAvg > 0
          ? Infinity
          : 0;
    const stockDays = recentAvg > 0 ? stock / (recentAvg / 30) : Infinity;

    const stage =
      n <= introMonths
        ? '導入期'
        : growth >= growthLine
          ? '成長期'
          : growth <= -declineLine
            ? '衰退期'
            : '成熟期';
    const growthText = Number.isFinite(growth) ? formatPercent(growth) : '前期沒有銷量';
    const ruleRows = [
      ['導入期', `資料月數 ≤ ${introMonths}`, `${n} 個月`, n <= introMonths ? '命中' : '未命中'],
      [
        '成長期',
        `近 ${window} 個月平均比前 ${window} 個月成長 ≥ ${formatPercent(growthLine, 0)}`,
        growthText,
        n > introMonths && growth >= growthLine ? '命中' : '未命中',
      ],
      [
        '衰退期',
        `近 ${window} 個月平均比前 ${window} 個月下滑 ≥ ${formatPercent(declineLine, 0)}`,
        growthText,
        n > introMonths && growth <= -declineLine ? '命中' : '未命中',
      ],
      ['成熟期', '以上都沒有命中', growthText, stage === '成熟期' ? '命中' : '未命中'],
    ];
    const overstocked = stockDays > overstock;
    const tables: ResultTable[] = [
      {
        caption: '階段判斷規則（由上往下判斷）',
        headers: ['階段', '條件', '數值', '結果'],
        rows: ruleRows,
      },
    ];
    const notes = [stageActions[stage]!];
    if (stage === '衰退期' && overstocked) {
      const steps = [1 / 3, 2 / 3, 1].map((f) => Math.floor(margin * f * 100) / 100);
      tables.push({
        caption: '清倉折扣路徑',
        headers: ['階段', '折扣', '條件'],
        rows: steps.map((d, i) => [
          `第 ${i + 1} 階段（第 ${i * 2 + 1}–${i * 2 + 2} 週）`,
          `${formatPercent(d, 0)} off`,
          i === 2 ? '售價等於成本，不再往下降' : '兩週內庫存天數沒有明顯下降才進入下一階段',
        ]),
      });
      notes.push(
        `庫存可賣 ${formatNumber(Math.round(stockDays))} 天，超過 ${overstock} 天，建議依清倉折扣路徑分階段降價。`,
      );
    } else if (overstocked) {
      notes.push(
        `庫存可賣 ${Number.isFinite(stockDays) ? formatNumber(Math.round(stockDays)) : '無限'} 天，超過 ${overstock} 天，先暫停進貨。`,
      );
    }
    return {
      metrics: [
        {
          label: '生命週期階段',
          value: stage,
          ...(stage === '衰退期' ? { tone: 'warn' as const } : {}),
        },
        { label: '近期成長率', value: growthText, note: `近 ${window} 個月對前 ${window} 個月` },
        {
          label: '庫存可賣天數',
          value: Number.isFinite(stockDays)
            ? `${formatNumber(Math.round(stockDays))} 天`
            : '沒有銷量',
          tone: overstocked ? 'bad' : 'good',
        },
        { label: '近期月均銷量', value: `${formatNumber(Math.round(recentAvg))} 件` },
      ],
      tables,
      notes,
    };
  },
  limits: [
    '只看銷量趨勢，沒有考慮季節性。季節性商品請拿去年同期比較，或調高門檻。',
    '比較區間取最近 3 個月和再往前 3 個月；資料少於 6 個月時，兩段各取一半。',
    '清倉路徑把折扣分三段，最後一段等於毛利率，也就是賣到成本價為止。',
  ],
};

// ---------- 菜單獲利矩陣 ----------

const menuFields = [
  {
    key: 'data',
    label: '菜單品項',
    kind: 'textarea',
    default: [
      '品項,成本,售價,月銷量',
      '招牌牛肉麵,95,220,620',
      '番茄蛋麵,40,150,380',
      '紅燒排骨飯,70,180,210',
      '麻醬涼麵,25,110,450',
      '滷味拼盤,35,120,90',
      '酸辣湯,15,60,140',
    ].join('\n'),
    rows: 8,
    hint: '第一列是欄位名稱：品項、成本、售價、月銷量。',
  },
  {
    key: 'method',
    label: '分界方式',
    kind: 'select',
    default: 'ks',
    options: [
      { value: 'ks', label: '加權平均毛利＋70% 人氣' },
      { value: 'median', label: '中位數' },
    ],
  },
] as const satisfies readonly FieldSpec[];

const menuActions = {
  明星: '維持品質與售價，放在菜單最顯眼的位置。',
  主力: '受歡迎但毛利低：小幅調價、調整份量或搭配高毛利配菜。',
  潛力: '毛利高但點的人少：換到菜單顯眼位置、改名稱或描述，請店員推薦。',
  待檢討: '毛利低也不受歡迎：考慮下架或重新設計。',
} as const;

export const menuMatrix: ToolSpec = {
  id: 'menu-matrix',
  fields: menuFields,
  compute(values) {
    const method = readText(values, 'method') === 'median' ? 'median' : 'ks';
    const items = parseTable(
      readText(values, 'data'),
      [
        {
          key: 'name',
          label: '品項',
          aliases: ['品項', '菜名', '商品', 'item', 'name'],
          required: true,
        },
        { key: 'cost', label: '成本', aliases: ['成本', 'cost'], required: true },
        { key: 'price', label: '售價', aliases: ['售價', '價格', 'price'], required: true },
        { key: 'qty', label: '月銷量', aliases: ['月銷量', '銷量', '數量', 'qty'], required: true },
      ],
      '菜單品項',
    ).map((r) => {
      const cost = parseCell(r.get('cost'), '成本', r.line);
      const price = parseCell(r.get('price'), '售價', r.line);
      const qty = parseCell(r.get('qty'), '月銷量', r.line);
      return { name: r.get('name') || `第 ${r.line} 行`, cost, price, qty, cm: price - cost };
    });
    if (items.length < 2) throw new InputError('至少要有 2 個品項才能比較。');
    const totalQty = sum(items.map((i) => i.qty));
    if (totalQty === 0) throw new InputError('所有品項的月銷量都是 0，無法計算人氣。');
    const weightedCm = sum(items.map((i) => i.cm * i.qty)) / totalQty;
    const cmLine = method === 'ks' ? weightedCm : median(items.map((i) => i.cm));
    const popLine =
      method === 'ks' ? (1 / items.length) * 0.7 : median(items.map((i) => i.qty)) / totalQty;
    const rows = items.map((i) => {
      const mix = i.qty / totalQty;
      const popular = mix >= popLine;
      const profitable = i.cm >= cmLine;
      const quadrant = (
        popular ? (profitable ? '明星' : '主力') : profitable ? '潛力' : '待檢討'
      ) as keyof typeof menuActions;
      return { ...i, mix, popular, profitable, quadrant };
    });
    const count = (q: keyof typeof menuActions) => rows.filter((r) => r.quadrant === q).length;
    const totalProfit = sum(items.map((i) => i.cm * i.qty));
    const losing = rows.filter((r) => r.cm < 0);
    return {
      metrics: [
        {
          label: '每月毛利',
          value: formatMoney(totalProfit),
          tone: totalProfit >= 0 ? 'good' : 'bad',
        },
        {
          label: '毛利分界',
          value: formatMoney(cmLine),
          note: method === 'ks' ? '加權平均毛利額' : '毛利額中位數',
        },
        {
          label: '人氣分界',
          value: formatPercent(popLine),
          note: method === 'ks' ? '平均銷量占比 × 70%' : '銷量中位數的占比',
        },
        {
          label: '明星／主力／潛力／待檢討',
          value: `${count('明星')}／${count('主力')}／${count('潛力')}／${count('待檢討')}`,
        },
      ],
      tables: [
        {
          caption: '四象限分類',
          headers: ['品項', '毛利額', '毛利率', '銷量占比', '人氣', '毛利', '象限', '建議'],
          rows: rows.map((r) => [
            r.name,
            formatMoney(r.cm),
            r.price > 0 ? formatPercent(r.cm / r.price) : '—',
            formatPercent(r.mix),
            r.popular ? '高' : '低',
            r.profitable ? '高' : '低',
            r.quadrant,
            menuActions[r.quadrant],
          ]),
        },
      ],
      notes: losing.map((r) => `${r.name} 的售價低於成本，每賣一份虧 ${formatMoney(-r.cm)}。`),
    };
  },
  limits: [
    '預設分界採 Kasavana 與 Smith 的菜單工程法：毛利額高於加權平均為高毛利，銷量占比達平均占比的 70% 為高人氣。等於分界值時算高。',
    '中位數分界用毛利額和銷量的中位數，適合品項少、銷量差距大的菜單。',
    '成本只算食材，人力和租金沒有分攤進去。',
  ],
};

// ---------- 組合包定價 ----------

const bundleFields = [
  {
    key: 'data',
    label: '組合商品',
    kind: 'textarea',
    default: ['商品,成本,售價', '保溫瓶 500ml,320,890', '杯刷,30,120', '杯套,45,190'].join('\n'),
    rows: 5,
    hint: '第一列是欄位名稱：商品、成本、售價，至少 2 項。',
  },
  {
    key: 'target',
    label: '目標毛利率',
    kind: 'percent',
    default: '50',
    unit: '%',
    min: 0,
    max: 99,
  },
  {
    key: 'maxDiscount',
    label: '最高折扣',
    kind: 'percent',
    default: '15',
    unit: '% off',
    min: 0,
    max: 90,
    hint: '組合價最多比單買總價便宜多少。',
  },
] as const satisfies readonly FieldSpec[];

export const bundlePricing: ToolSpec = {
  id: 'bundle-pricing',
  fields: bundleFields,
  compute(values) {
    const target = readNumber(values, bundleFields, 'target');
    const maxDiscount = readNumber(values, bundleFields, 'maxDiscount');
    const items = parseTable(
      readText(values, 'data'),
      [
        {
          key: 'name',
          label: '商品',
          aliases: ['商品', '商品名稱', '品名', 'name'],
          required: true,
        },
        { key: 'cost', label: '成本', aliases: ['成本', 'cost'], required: true },
        { key: 'price', label: '售價', aliases: ['售價', '價格', 'price'], required: true },
      ],
      '組合商品',
    ).map((r) => ({
      name: r.get('name') || `第 ${r.line} 行`,
      cost: parseCell(r.get('cost'), '成本', r.line),
      price: parseCell(r.get('price'), '售價', r.line),
    }));
    if (items.length < 2) throw new InputError('組合至少要有 2 項商品。');
    const listTotal = sum(items.map((i) => i.price));
    const costTotal = sum(items.map((i) => i.cost));
    if (listTotal === 0) throw new InputError('商品售價加總是 0，請確認售價。');
    const at = (percentOff: number) => {
      const price = Math.floor(listTotal * (1 - percentOff / 100));
      const profit = price - costTotal;
      return { percentOff, price, profit, margin: price > 0 ? profit / price : -Infinity };
    };
    let best: ReturnType<typeof at> | undefined;
    for (let d = 0; d <= Math.round(maxDiscount * 100); d++) {
      const option = at(d);
      if (option.margin >= target) best = option;
    }
    const levels = [0, 5, 10, 15, 20, 25, 30].map(at);
    return {
      metrics: [
        {
          label: '建議組合價',
          value: best ? formatMoney(best.price) : '達不到目標毛利',
          tone: best ? 'good' : 'bad',
          ...(best ? { note: `比單買便宜 ${best.percentOff}%` } : {}),
        },
        { label: '組合毛利', value: best ? formatMoney(best.profit) : '—' },
        { label: '組合毛利率', value: best ? formatPercent(best.margin) : '—' },
        { label: '單買總價', value: formatMoney(listTotal) },
        { label: '單買毛利率', value: formatPercent((listTotal - costTotal) / listTotal) },
      ],
      tables: [
        {
          caption: '折扣與毛利對照',
          headers: ['折扣', '組合價', '毛利', '毛利率', `達到 ${formatPercent(target, 0)}`],
          rows: levels.map((l) => [
            `${l.percentOff}% off`,
            formatMoney(l.price),
            formatMoney(l.profit),
            Number.isFinite(l.margin) ? formatPercent(l.margin) : '—',
            l.margin >= target ? '是' : '否',
          ]),
        },
        {
          caption: '組合內容',
          headers: ['商品', '成本', '售價', '占單買總價'],
          rows: items.map((i) => [
            i.name,
            formatMoney(i.cost),
            formatMoney(i.price),
            formatPercent(i.price / listTotal),
          ]),
        },
      ],
      notes: best
        ? [
            `在最高折扣 ${formatPercent(maxDiscount, 0)} 以內，${best.percentOff}% off 是仍能維持目標毛利率的最大折扣。`,
          ]
        : ['不打折的毛利率也低於目標，請調整商品組合或目標毛利率。'],
    };
  },
  limits: [
    '建議組合價是「最高折扣以內、毛利率仍達目標」的最大折扣，以 1% 為一級，價格無條件捨去到元。',
    '成本請包含商品成本與每件分攤的包材；平台抽成和運費請先算進成本，或調高目標毛利率。',
  ],
};

export const productTools: readonly ToolSpec[] = [
  titleScore,
  productSchema,
  listingCheck,
  reorderPoint,
  productStage,
  menuMatrix,
  bundlePricing,
];
