import { readText, type FieldSpec } from '../format';
import { BASE_RULES, optionLabel, required, toneOptions, type AiToolSpec } from './shared';

const copyFields = [
  { key: 'product', label: '商品名稱', kind: 'text', default: '冷萃咖啡濾掛包 10 入' },
  {
    key: 'features',
    label: '商品特色',
    kind: 'textarea',
    rows: 4,
    default: '衣索比亞淺焙豆\n冷水沖泡 8 小時\n每包 12 公克\n可放冷藏 3 天',
    hint: '一行一個特色，寫事實與規格。',
  },
  { key: 'audience', label: '目標客群', kind: 'text', default: '上班族、想在家做冷萃的人' },
  {
    key: 'channel',
    label: '用途',
    kind: 'select',
    default: 'marketplace',
    options: [
      { value: 'marketplace', label: '購物平台商品頁' },
      { value: 'website', label: '品牌官網' },
      { value: 'social', label: '社群貼文' },
    ],
  },
  { key: 'tone', label: '語氣', kind: 'select', default: 'friendly', options: toneOptions },
] as const satisfies readonly FieldSpec[];

const channelGuide: Record<string, string> = {
  marketplace: '輸出：一行商品標題（30 字內），接著 5 點賣點條列，最後一段 80 字內的商品說明。',
  website: '輸出：一句主標、一段 120 字內的介紹，再用小標分段說明特色與使用方式。',
  social: '輸出：一則 150 字內的貼文，開頭一句吸引注意，結尾附 3 到 5 個 hashtag。',
};

export const productCopy: AiToolSpec = {
  id: 'product-copy',
  fields: copyFields,
  prompt(values) {
    const product = required(values, copyFields, 'product');
    const features = required(values, copyFields, 'features');
    const audience = readText(values, 'audience');
    const channel = readText(values, 'channel');
    const tone = optionLabel(copyFields, 'tone', readText(values, 'tone'));
    return {
      system: `${BASE_RULES}\n你負責撰寫商品文案，語氣${tone}。\n${channelGuide[channel] ?? channelGuide.marketplace}`,
      user: `商品名稱：${product}\n目標客群：${audience || '未指定'}\n商品特色：\n${features}`,
    };
  },
  limits: ['產生的文案要自己檢查一次，特別是成分、功效和價格。食品、化粧品有廣告法規限制。'],
};

const replyFields = [
  {
    key: 'message',
    label: '顧客訊息',
    kind: 'textarea',
    rows: 5,
    default: '我上週訂的保溫瓶今天才到，而且瓶蓋有刮痕，可以怎麼處理？',
  },
  {
    key: 'policy',
    label: '可以提供的處理方式',
    kind: 'textarea',
    rows: 3,
    default: '7 天內可換新品，運費由我們負擔\n或退 50 元購物金',
    hint: '只寫你確定能做到的，助理不會承諾清單以外的事。',
  },
  { key: 'shop', label: '店名', kind: 'text', default: '小日子選物' },
  { key: 'tone', label: '語氣', kind: 'select', default: 'friendly', options: toneOptions },
] as const satisfies readonly FieldSpec[];

export const customerReply: AiToolSpec = {
  id: 'customer-reply',
  fields: replyFields,
  prompt(values) {
    const message = required(values, replyFields, 'message');
    const policy = readText(values, 'policy');
    const shop = readText(values, 'shop');
    const tone = optionLabel(replyFields, 'tone', readText(values, 'tone'));
    return {
      system: `${BASE_RULES}\n你是${shop || '店家'}的客服，語氣${tone}。先回應顧客的感受，再說明處理方式和下一步。只能提供「可以提供的處理方式」裡的方案，不要承諾其他補償。回覆在 150 字內。`,
      user: `顧客訊息：\n${message}\n\n可以提供的處理方式：\n${policy || '尚未提供，請請顧客提供訂單編號與照片，說明會盡快確認。'}`,
    };
  },
  limits: ['回覆前請確認訂單狀況；助理看不到你的訂單系統。'],
};

const reviewFields = [
  {
    key: 'review',
    label: '評價內容',
    kind: 'textarea',
    rows: 4,
    default: '包裝很用心，但出貨等了五天，有點久。',
  },
  {
    key: 'stars',
    label: '星等',
    kind: 'select',
    default: '3',
    options: ['5', '4', '3', '2', '1'].map((s) => ({ value: s, label: `${s} 顆星` })),
  },
  { key: 'shop', label: '店名', kind: 'text', default: '小日子選物' },
  {
    key: 'facts',
    label: '要補充的事實',
    kind: 'textarea',
    rows: 2,
    default: '目前出貨時間已縮短為 2 個工作天',
    hint: '可以不填。',
  },
] as const satisfies readonly FieldSpec[];

export const reviewReply: AiToolSpec = {
  id: 'review-reply',
  fields: reviewFields,
  prompt(values) {
    const review = required(values, reviewFields, 'review');
    const stars = readText(values, 'stars');
    const shop = readText(values, 'shop');
    const facts = readText(values, 'facts');
    return {
      system: `${BASE_RULES}\n你代表${shop || '店家'}公開回覆買家評價。感謝買家，具體回應評價提到的內容；低星評價先致歉並說明改善，不要辯解。回覆在 100 字內，寫三個版本，用「版本一／版本二／版本三」分段。`,
      user: `星等：${stars} 顆星\n評價：${review}${facts ? `\n可以補充的事實：${facts}` : ''}`,
    };
  },
  limits: ['公開回覆不要寫出買家的姓名、電話或訂單編號。'],
};

export const tools: readonly AiToolSpec[] = [productCopy, customerReply, reviewReply];
