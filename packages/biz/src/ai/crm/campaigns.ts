import { readText, type FieldSpec } from '../../format';
import { BASE_RULES, required, toneOptions, type AiToolSpec } from '../shared';
import { describe, PRIVACY_LIMIT, REVIEW_LIMIT } from './helpers';

// --- 生日月行銷 ---------------------------------------------------------

const birthdayFields = [
  { key: 'brand', label: '品牌名稱', kind: 'text', default: '小日子選物' },
  { key: 'category', label: '商品類型', kind: 'text', default: '生活雜貨與香氛' },
  {
    key: 'tiers',
    label: '會員等級',
    kind: 'textarea',
    rows: 3,
    default: '一般會員\n銀卡（年消費 5,000 元以上）\n金卡（年消費 15,000 元以上）',
    hint: '一行一個等級，可以附門檻。',
  },
  {
    key: 'budget',
    label: '每位會員的優惠預算',
    kind: 'money',
    default: '150',
    unit: '元',
    min: 0,
    max: 100000,
  },
  { key: 'tone', label: '語氣', kind: 'select', default: 'friendly', options: toneOptions },
] as const satisfies readonly FieldSpec[];

export const birthdayCampaign: AiToolSpec = {
  id: 'birthday-campaign',
  fields: birthdayFields,
  prompt(values) {
    required(values, birthdayFields, 'brand');
    required(values, birthdayFields, 'tiers');
    const data = describe(birthdayFields, values, ['brand', 'category', 'tiers', 'budget', 'tone']);
    return {
      system: `${BASE_RULES}
你負責規劃會員生日月的行銷方案。
輸出：
1. 三個階段：生日前一週的預告、生日當天的祝福與優惠、生日月月底前的提醒。每個階段寫目的、發送時間與優惠內容。
2. 各會員等級的差異：每個等級的優惠內容與單人成本，總成本不超過使用者的預算；超過就改用較低成本的做法。
3. 三個管道（LINE、Email、簡訊）各一則文案：LINE 與簡訊各自標明字數（簡訊 70 字內），Email 含主旨。
文案中的會員稱呼用「{會員稱呼}」，優惠到期日用「〔待補：到期日〕」。語氣依使用者指定。`,
      user: data,
    };
  },
  limits: [REVIEW_LIMIT, PRIVACY_LIMIT, '生日資料屬於個人資料，使用前請確認蒐集時已告知用途。'],
};

// --- VIP 專屬優惠 -------------------------------------------------------

const vipFields = [
  { key: 'brand', label: '品牌名稱', kind: 'text', default: '小日子選物' },
  { key: 'category', label: '商品類型', kind: 'text', default: '生活雜貨與香氛' },
  {
    key: 'aov',
    label: '平均客單價',
    kind: 'money',
    default: '900',
    unit: '元',
    min: 1,
    max: 10000000,
  },
  {
    key: 'tiers',
    label: '會員等級與人數',
    kind: 'textarea',
    rows: 3,
    default: '銀卡 約 600 人\n金卡 約 150 人\n鑽石卡 約 30 人',
  },
  {
    key: 'margin',
    label: '毛利率',
    kind: 'percent',
    default: '45',
    unit: '%',
    min: 1,
    max: 100,
    hint: '可以不填，填了會用來限制優惠成本。',
  },
] as const satisfies readonly FieldSpec[];

export const vipOffer: AiToolSpec = {
  id: 'vip-offer',
  fields: vipFields,
  prompt(values) {
    required(values, vipFields, 'tiers');
    required(values, vipFields, 'aov');
    const data = describe(vipFields, values, ['brand', 'category', 'aov', 'tiers', 'margin']);
    return {
      system: `${BASE_RULES}
你負責設計 VIP 會員的差異化優惠。
輸出：
1. 從「搶先購、專屬折扣、生日禮、免運、贈品」中，為每個等級挑 2 到 3 種，說明為什麼適合這個等級，並隨等級提高而加強。
2. 每個等級的優惠成本占客單價的比例；有毛利率時，要說明扣掉優惠後仍剩多少毛利。
3. 每個等級的 LINE 推播文案（60 字內）與一則 Email（主旨加內文 120 字內）。
不要設計無條件的全面折扣；折扣必須綁定等級或消費行為。優惠期限用「〔待補：期限〕」。`,
      user: data,
    };
  },
  limits: [REVIEW_LIMIT, '成本是依你填的客單價與毛利率估算，沒有包含庫存與人力成本。'],
};

// --- 再行銷排程 ---------------------------------------------------------

const remarketingFields = [
  {
    key: 'segment',
    label: '客群',
    kind: 'select',
    default: 'dormant',
    options: [
      { value: 'new', label: '新客（首購 30 天內）' },
      { value: 'active', label: '活躍會員' },
      { value: 'dormant', label: '沉睡會員（90 天以上沒購買）' },
      { value: 'cart', label: '加入購物車未結帳' },
    ],
  },
  {
    key: 'offer',
    label: '活動或商品',
    kind: 'textarea',
    rows: 3,
    default: '秋季新品香氛蠟燭上市，會員可享 85 折，活動期間 10 月 1 日至 10 月 14 日',
  },
  {
    key: 'channels',
    label: '主要管道',
    kind: 'select',
    default: 'all',
    options: [
      { value: 'all', label: 'LINE、簡訊、Email 都用' },
      { value: 'line', label: '只用 LINE' },
      { value: 'email', label: '只用 Email' },
    ],
  },
  {
    key: 'days',
    label: '排程天數',
    kind: 'integer',
    default: '14',
    unit: '天',
    min: 3,
    max: 60,
  },
] as const satisfies readonly FieldSpec[];

export const remarketingSchedule: AiToolSpec = {
  id: 'remarketing-schedule',
  fields: remarketingFields,
  prompt(values) {
    required(values, remarketingFields, 'offer');
    const data = describe(remarketingFields, values, ['segment', 'offer', 'channels', 'days']);
    return {
      system: `${BASE_RULES}
你負責排定再行銷訊息的發送時間表。
輸出：
1. 一張時間表（表格）：第幾天、管道、發送時段、這則訊息的目的。總天數不超過使用者指定的天數，同一位會員每週最多收到 3 則。
2. 時間表中每一則訊息的內文：LINE 80 字內、簡訊 70 字內、Email 含主旨與 120 字內內文。
3. 停止條件：會員下單、點擊退訂或連續兩則沒有反應時要停止或降頻。
只使用使用者管道選項中的管道。活動資訊不足時用「〔待補：…〕」標出。`,
      user: data,
    };
  },
  limits: [REVIEW_LIMIT, '最佳發送時段依客群而異，請用自己的後台數據校正。'],
};

// --- 沉睡會員喚醒 SOP ---------------------------------------------------

const winbackFields = [
  { key: 'industry', label: '產業', kind: 'text', default: '生活雜貨與香氛' },
  {
    key: 'cycle',
    label: '平均回購週期',
    kind: 'integer',
    default: '60',
    unit: '天',
    min: 1,
    max: 1000,
  },
  {
    key: 'aov',
    label: '平均客單價',
    kind: 'money',
    default: '900',
    unit: '元',
    min: 1,
    max: 10000000,
  },
  {
    key: 'size',
    label: '沉睡名單人數',
    kind: 'integer',
    default: '1200',
    unit: '人',
    min: 0,
    max: 100000000,
    hint: '可以不填。',
  },
  {
    key: 'incentive',
    label: '可以給的誘因上限',
    kind: 'text',
    default: '85 折優惠券，或免運一次',
  },
] as const satisfies readonly FieldSpec[];

export const winbackSop: AiToolSpec = {
  id: 'winback-sop',
  fields: winbackFields,
  prompt(values) {
    required(values, winbackFields, 'cycle');
    required(values, winbackFields, 'aov');
    const data = describe(winbackFields, values, ['industry', 'cycle', 'aov', 'size', 'incentive']);
    return {
      system: `${BASE_RULES}
你負責設計沉睡會員的喚醒流程。
輸出：
1. 沉睡分級：以回購週期的倍數定義輕度、中度、重度沉睡（寫出各自的天數範圍與判斷依據）。
2. 每個等級的三階段流程：軟喚醒（不給折扣）、誘因、最後通知。每階段寫發送時間、管道與文案（LINE 80 字內、Email 含主旨）。誘因只能使用使用者提供的上限。
3. 每個階段預期的回應情境，要明說這是沒有實際數據的假設區間，不要寫成保證。
4. 停損點：什麼情況下停止寄送並把會員移出名單，以及單人喚醒成本與客單價的比較。
文案稱呼用「{會員稱呼}」，期限用「〔待補：期限〕」。`,
      user: data,
    };
  },
  limits: [REVIEW_LIMIT, '回應率沒有你的歷史資料可以驗證，只能當作規劃用的假設。'],
};

// --- 客單價提升 ---------------------------------------------------------

const aovFields = [
  {
    key: 'aov',
    label: '目前平均客單價',
    kind: 'money',
    default: '780',
    unit: '元',
    min: 1,
    max: 10000000,
  },
  {
    key: 'orders',
    label: '每月訂單數',
    kind: 'integer',
    default: '1500',
    unit: '筆',
    min: 0,
    max: 100000000,
    hint: '可以不填。',
  },
  {
    key: 'products',
    label: '商品結構',
    kind: 'textarea',
    rows: 5,
    default:
      '主力商品：香氛蠟燭 480 元（銷量最高）\n配件：燭芯剪、燭台 150–290 元\n高單價：禮盒組 1,280 元\n免運門檻：目前 1,000 元',
    hint: '寫商品類別、價位與銷量高低。',
  },
  { key: 'goal', label: '想達成的目標', kind: 'text', default: '客單價提高 15%' },
] as const satisfies readonly FieldSpec[];

export const aovBoost: AiToolSpec = {
  id: 'aov-boost',
  fields: aovFields,
  prompt(values) {
    required(values, aovFields, 'aov');
    required(values, aovFields, 'products');
    const data = describe(aovFields, values, ['aov', 'orders', 'products', 'goal']);
    return {
      system: `${BASE_RULES}
你負責依商品結構提出提高客單價的做法。
輸出：
1. 三到五個做法，每個包含：做法名稱、怎麼設定（商品組合、價格、門檻）、為什麼適合這個商品結構。可以用組合優惠、加購推薦、滿額門檻或階梯贈品。
2. 滿額門檻的建議值：以目前客單價為基準，寫出你用的計算方式；門檻只當起點，要請使用者用訂單分布驗證。
3. 每個做法用使用者填的數字估算增加的營收範圍，並寫明假設；訂單數未提供時只列每筆訂單的增加金額。
4. 先做哪一個、怎麼知道有沒有效（要追蹤的指標）。`,
      user: data,
    };
  },
  limits: ['營收估算建立在假設上，不代表實際成效；請小範圍測試後再擴大。'],
};

// --- 會員時刻訊息（年度回顧與里程碑） -----------------------------------

const momentFields = [
  {
    key: 'type',
    label: '訊息類型',
    kind: 'select',
    default: 'wrapped',
    options: [
      { value: 'wrapped', label: '年度回顧' },
      { value: 'repeat', label: '第 N 次回購' },
      { value: 'anniversary', label: '加入週年' },
      { value: 'spend', label: '累積消費達標' },
      { value: 'first', label: '首購滿月' },
    ],
  },
  { key: 'brand', label: '品牌名稱', kind: 'text', default: '小日子選物' },
  { key: 'nickname', label: '會員稱呼', kind: 'text', default: '小明', hint: '用暱稱或代稱即可。' },
  {
    key: 'facts',
    label: '這位會員的數據',
    kind: 'textarea',
    rows: 4,
    default:
      '加入 2 年又 3 個月\n今年下單 7 次，共消費 6,300 元\n最常買：檸檬草香氛蠟燭\n平均每 52 天回購一次',
    hint: '只寫你確定的數字。',
  },
  { key: 'tone', label: '語氣', kind: 'select', default: 'friendly', options: toneOptions },
] as const satisfies readonly FieldSpec[];

export const memberMoment: AiToolSpec = {
  id: 'member-moment',
  fields: momentFields,
  prompt(values) {
    required(values, momentFields, 'brand');
    required(values, momentFields, 'facts');
    const type = readText(values, 'type');
    const data = describe(momentFields, values, ['type', 'brand', 'nickname', 'facts', 'tone']);
    const extra =
      type === 'wrapped'
        ? '這是年度回顧：先給會員一個有趣但不誇張的稱號，再用 3 到 4 段把數據寫成故事（年資、次數、金額、最愛品項、回購間隔）。'
        : '這是里程碑慶祝：重點放在這個時刻對會員的意義，數據只引用必要的一兩項。';
    return {
      system: `${BASE_RULES}
你負責撰寫會員專屬的慶祝訊息。${extra}
輸出：
1. 一則 LINE 私訊（150 字內）。
2. 兩到三個回饋建議，每個附單人成本的大致範圍與適合的原因。
3. 一則會員可以公開分享的貼文草稿（不含任何個資）。
4. 建議的發送時機。
只引用使用者提供的數據，缺少的用「〔待補：…〕」。`,
      user: data,
    };
  },
  limits: [PRIVACY_LIMIT, '訊息中的數字請對照會員實際紀錄，寫錯會讓會員覺得被監控或被敷衍。'],
};

export const tools: readonly AiToolSpec[] = [
  birthdayCampaign,
  vipOffer,
  remarketingSchedule,
  winbackSop,
  aovBoost,
  memberMoment,
];
