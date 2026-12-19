/** Schema.org JSON-LD builders for the types Google documents rich results for. */

export const schemaTypes = {
  Product: '商品',
  FAQPage: '常見問題',
  Article: '文章',
  LocalBusiness: '實體店家',
  Organization: '公司或品牌',
  BreadcrumbList: '麵包屑導覽',
} as const;
export type SchemaType = keyof typeof schemaTypes;

export interface SchemaField {
  key: string;
  label: string;
  kind: 'text' | 'textarea' | 'url' | 'number' | 'select';
  required?: boolean;
  hint?: string;
  placeholder?: string;
  options?: readonly { value: string; label: string }[];
  default?: string;
}

export const schemaFields: Record<SchemaType, readonly SchemaField[]> = {
  Product: [
    { key: 'name', label: '商品名稱', kind: 'text', required: true, default: '手沖濾掛咖啡 10 入' },
    {
      key: 'image',
      label: '商品圖片網址',
      kind: 'url',
      required: true,
      default: 'https://example.com/coffee.jpg',
    },
    {
      key: 'description',
      label: '商品說明',
      kind: 'textarea',
      default: '淺焙衣索比亞豆，每包 12 公克。',
    },
    { key: 'brand', label: '品牌', kind: 'text', default: '範例咖啡' },
    { key: 'sku', label: 'SKU', kind: 'text', default: 'DRIP-10' },
    { key: 'gtin13', label: 'EAN-13 條碼', kind: 'text', hint: '13 碼數字，沒有可留空。' },
    { key: 'price', label: '售價', kind: 'number', required: true, default: '350' },
    { key: 'currency', label: '幣別', kind: 'text', default: 'TWD' },
    {
      key: 'availability',
      label: '庫存狀態',
      kind: 'select',
      default: 'InStock',
      options: [
        { value: 'InStock', label: '有庫存' },
        { value: 'OutOfStock', label: '缺貨' },
        { value: 'PreOrder', label: '預購' },
      ],
    },
    { key: 'url', label: '商品頁網址', kind: 'url', default: 'https://example.com/products/drip' },
    { key: 'ratingValue', label: '平均評分', kind: 'number', hint: '1 到 5，沒有評價請留空。' },
    { key: 'reviewCount', label: '評價數', kind: 'number' },
  ],
  FAQPage: [
    {
      key: 'faq',
      label: '問答',
      kind: 'textarea',
      required: true,
      hint: '問題一行、答案一行，每組之間空一行。',
      default: '多久出貨？\n付款後 2 個工作天內出貨。\n\n可以退貨嗎？\n到貨 7 天內可申請退貨。',
    },
  ],
  Article: [
    {
      key: 'headline',
      label: '標題',
      kind: 'text',
      required: true,
      default: '濾掛咖啡怎麼沖比較好喝',
    },
    { key: 'image', label: '主圖網址', kind: 'url', default: 'https://example.com/article.jpg' },
    { key: 'author', label: '作者', kind: 'text', required: true, default: '王小明' },
    {
      key: 'datePublished',
      label: '發布日期',
      kind: 'text',
      placeholder: '2026-12-20',
      default: '2026-12-20',
    },
    { key: 'dateModified', label: '更新日期', kind: 'text', placeholder: '2026-12-20' },
    { key: 'publisher', label: '發布單位', kind: 'text', default: '範例咖啡' },
  ],
  LocalBusiness: [
    { key: 'name', label: '店名', kind: 'text', required: true, default: '範例咖啡 中山店' },
    { key: 'telephone', label: '電話', kind: 'text', default: '+886-2-2345-6789' },
    {
      key: 'streetAddress',
      label: '街道地址',
      kind: 'text',
      required: true,
      default: '中山北路一段 1 號',
    },
    { key: 'addressLocality', label: '行政區', kind: 'text', default: '中山區' },
    { key: 'addressRegion', label: '縣市', kind: 'text', default: '台北市' },
    { key: 'postalCode', label: '郵遞區號', kind: 'text', default: '104' },
    {
      key: 'openingHours',
      label: '營業時間',
      kind: 'text',
      hint: '例如 Mo-Fr 09:00-18:00，多段用逗號分開。',
      default: 'Mo-Fr 09:00-18:00, Sa 10:00-17:00',
    },
    { key: 'url', label: '網站', kind: 'url', default: 'https://example.com' },
    { key: 'image', label: '店面照片網址', kind: 'url' },
    { key: 'priceRange', label: '價位', kind: 'text', placeholder: '$$' },
  ],
  Organization: [
    { key: 'name', label: '名稱', kind: 'text', required: true, default: '範例咖啡有限公司' },
    { key: 'url', label: '網站', kind: 'url', required: true, default: 'https://example.com' },
    { key: 'logo', label: 'Logo 網址', kind: 'url', default: 'https://example.com/logo.png' },
    { key: 'telephone', label: '客服電話', kind: 'text' },
    { key: 'email', label: '客服 Email', kind: 'text' },
    {
      key: 'sameAs',
      label: '社群連結',
      kind: 'textarea',
      hint: '一行一個網址。',
      default: 'https://www.facebook.com/example\nhttps://www.instagram.com/example',
    },
  ],
  BreadcrumbList: [
    {
      key: 'items',
      label: '路徑',
      kind: 'textarea',
      required: true,
      hint: '一行一層，格式為「名稱 | 網址」。',
      default:
        '首頁 | https://example.com/\n咖啡 | https://example.com/coffee/\n濾掛咖啡 | https://example.com/coffee/drip/',
    },
  ],
};

type Values = Readonly<Record<string, string>>;
type Json = string | number | Json[] | { [key: string]: Json };

const clean = (obj: Record<string, Json | undefined>) =>
  Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== '')) as Record<
    string,
    Json
  >;

const lines = (text: string) =>
  text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

/** Builds the JSON-LD object, or returns the problems to fix. */
export function buildSchema(
  type: SchemaType,
  values: Values,
): { data?: Record<string, Json>; problems: string[] } {
  const v = (key: string) => (values[key] ?? '').trim();
  const problems = schemaFields[type]
    .filter((f) => f.required && !v(f.key))
    .map((f) => `請填寫「${f.label}」。`);
  for (const f of schemaFields[type]) {
    if (f.kind === 'url' && v(f.key) && !/^https?:\/\/\S+$/.test(v(f.key)))
      problems.push(`「${f.label}」要是 http 或 https 開頭的完整網址。`);
    if (f.kind === 'number' && v(f.key) && !Number.isFinite(Number(v(f.key))))
      problems.push(`「${f.label}」要填數字。`);
  }
  if (problems.length) return { problems };
  const base = { '@context': 'https://schema.org', '@type': type };
  switch (type) {
    case 'Product': {
      if (v('gtin13') && !/^\d{13}$/.test(v('gtin13')))
        return { problems: ['EAN-13 條碼要 13 碼數字。'] };
      const rating =
        v('ratingValue') && v('reviewCount')
          ? {
              '@type': 'AggregateRating',
              ratingValue: Number(v('ratingValue')),
              reviewCount: Number(v('reviewCount')),
            }
          : undefined;
      return {
        problems: [],
        data: clean({
          ...base,
          name: v('name'),
          image: v('image'),
          description: v('description'),
          brand: v('brand') ? { '@type': 'Brand', name: v('brand') } : undefined,
          sku: v('sku'),
          gtin13: v('gtin13'),
          offers: clean({
            '@type': 'Offer',
            price: Number(v('price')),
            priceCurrency: v('currency') || 'TWD',
            availability: `https://schema.org/${v('availability') || 'InStock'}`,
            url: v('url'),
          }),
          aggregateRating: rating,
        }),
      };
    }
    case 'FAQPage': {
      const groups = v('faq')
        .split(/\r?\n\s*\r?\n/)
        .map(lines)
        .filter((g) => g.length);
      const bad = groups.findIndex((g) => g.length < 2);
      if (bad >= 0) return { problems: [`第 ${bad + 1} 組問答缺少答案。`] };
      return {
        problems: [],
        data: {
          ...base,
          mainEntity: groups.map(([q, ...a]) => ({
            '@type': 'Question',
            name: q!,
            acceptedAnswer: { '@type': 'Answer', text: a.join('\n') },
          })),
        },
      };
    }
    case 'Article':
      return {
        problems: [],
        data: clean({
          ...base,
          headline: v('headline'),
          image: v('image') ? [v('image')] : undefined,
          author: { '@type': 'Person', name: v('author') },
          datePublished: v('datePublished'),
          dateModified: v('dateModified'),
          publisher: v('publisher') ? { '@type': 'Organization', name: v('publisher') } : undefined,
        }),
      };
    case 'LocalBusiness':
      return {
        problems: [],
        data: clean({
          ...base,
          name: v('name'),
          telephone: v('telephone'),
          address: clean({
            '@type': 'PostalAddress',
            streetAddress: v('streetAddress'),
            addressLocality: v('addressLocality'),
            addressRegion: v('addressRegion'),
            postalCode: v('postalCode'),
            addressCountry: 'TW',
          }),
          openingHours: v('openingHours')
            ? v('openingHours')
                .split(/[,，]/)
                .map((s) => s.trim())
                .filter(Boolean)
            : undefined,
          url: v('url'),
          image: v('image'),
          priceRange: v('priceRange'),
        }),
      };
    case 'Organization':
      return {
        problems: [],
        data: clean({
          ...base,
          name: v('name'),
          url: v('url'),
          logo: v('logo'),
          contactPoint:
            v('telephone') || v('email')
              ? clean({
                  '@type': 'ContactPoint',
                  contactType: 'customer service',
                  telephone: v('telephone'),
                  email: v('email'),
                })
              : undefined,
          sameAs: lines(v('sameAs')).length ? lines(v('sameAs')) : undefined,
        }),
      };
    case 'BreadcrumbList': {
      const items = lines(v('items')).map((line) => line.split('|').map((s) => s.trim()));
      const bad = items.findIndex(
        (parts) => parts.length < 2 || !parts[0] || !/^https?:\/\//.test(parts[1] ?? ''),
      );
      if (bad >= 0) return { problems: [`第 ${bad + 1} 行要寫成「名稱 | 網址」。`] };
      return {
        problems: [],
        data: {
          ...base,
          itemListElement: items.map(([name, item], i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: name!,
            item: item!,
          })),
        },
      };
    }
  }
}

/** Script tag ready to paste; escapes "<" so the JSON cannot close the tag early. */
export function schemaScript(data: Record<string, Json>): string {
  const json = JSON.stringify(data, null, 2).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">\n${json}\n</script>`;
}

export function defaultSchemaValues(type: SchemaType): Record<string, string> {
  return Object.fromEntries(schemaFields[type].map((f) => [f.key, f.default ?? '']));
}
