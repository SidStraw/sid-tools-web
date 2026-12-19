import { readText, type FieldSpec } from '../../format';
import { BASE_RULES, required, type AiToolSpec } from '../shared';
import { describe, PRIVACY_LIMIT, REVIEW_LIMIT } from './helpers';

// --- 會員等級制度 -------------------------------------------------------

const tierFields = [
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
    key: 'revenue',
    label: '月營收',
    kind: 'money',
    default: '1200000',
    unit: '元',
    min: 0,
    max: 100000000000,
  },
  {
    key: 'members',
    label: '會員數',
    kind: 'integer',
    default: '8000',
    unit: '人',
    min: 1,
    max: 100000000,
  },
  {
    key: 'positioning',
    label: '品牌定位',
    kind: 'text',
    default: '中價位的生活雜貨，主打送禮與自用',
  },
  { key: 'levels', label: '等級數', kind: 'integer', default: '3', unit: '級', min: 2, max: 5 },
  {
    key: 'distribution',
    label: '會員年消費分布',
    kind: 'textarea',
    rows: 4,
    default: '前 5% 的會員年消費約 18,000 元以上\n前 20% 約 6,000 元以上\n前 50% 約 2,000 元以上',
    hint: '可以不填，沒填時模型會用假設，並標明。',
  },
  {
    key: 'weights',
    label: '升降等依據',
    kind: 'select',
    default: 'spend',
    options: [
      { value: 'spend', label: '只看消費金額' },
      { value: 'mixed', label: '消費為主，加上互動與推薦' },
    ],
  },
] as const satisfies readonly FieldSpec[];

export const membershipTiers: AiToolSpec = {
  id: 'membership-tiers',
  fields: tierFields,
  prompt(values) {
    required(values, tierFields, 'aov');
    required(values, tierFields, 'members');
    const data = describe(tierFields, values, [
      'aov',
      'revenue',
      'members',
      'positioning',
      'levels',
      'distribution',
      'weights',
    ]);
    return {
      system: `${BASE_RULES}
你負責設計會員等級制度。
輸出：
1. 等級表：每個等級的名稱、升等門檻（以年消費或累積點數表示）、預估占會員的比例。門檻要根據使用者提供的消費分布；沒有分布時，明說是假設並請使用者用實際資料校正。
2. 每個等級的權益，權益隨等級遞增，並標明單人每年的大致成本。
3. 升等、保級與降等的規則（含寬限期），以及會員怎麼知道自己離下一級還差多少。
4. 成本模擬：用使用者的會員數與預估占比，列出每個等級的權益總成本，以及占月營收的比例。
不要設計會讓整體毛利為負的權益。`,
      user: data,
    };
  },
  limits: [
    '門檻與占比是依你填的數字推算，請用實際的會員消費分布驗證後再公告。',
    '點數與儲值金可能涉及法規與會計處理，上線前請向專業人士確認。',
  ],
};

// --- POS 與線上會員整合 -------------------------------------------------

const posFields = [
  {
    key: 'stores',
    label: '實體店數',
    kind: 'integer',
    default: '3',
    unit: '間',
    min: 1,
    max: 10000,
  },
  {
    key: 'online',
    label: '線上平台',
    kind: 'text',
    default: 'Shopify 官網、LINE 官方帳號',
  },
  {
    key: 'goal',
    label: '想達成的目標',
    kind: 'textarea',
    rows: 3,
    default: '讓門市會員和官網會員用同一組帳號累點，並提高門市顧客加入 LINE 的比例',
  },
  {
    key: 'budget',
    label: '每月預算',
    kind: 'money',
    default: '20000',
    unit: '元',
    min: 0,
    max: 100000000,
    hint: '可以不填。',
  },
  {
    key: 'notes',
    label: '補充說明',
    kind: 'textarea',
    rows: 3,
    default: '客單價約 900 元，毛利率約 45%；目前門市使用紙本集點卡',
    hint: '客單價、毛利率與現有系統。',
  },
] as const satisfies readonly FieldSpec[];

export const posLoyaltyPlan: AiToolSpec = {
  id: 'pos-loyalty-plan',
  fields: posFields,
  prompt(values) {
    required(values, posFields, 'stores');
    required(values, posFields, 'goal');
    const data = describe(posFields, values, ['stores', 'online', 'goal', 'budget', 'notes']);
    return {
      system: `${BASE_RULES}
你負責規劃實體店與線上會員的整合。
輸出：
1. 會員身分如何統一（例如手機號碼、LINE 帳號、QR Code 集點卡），各自的優缺點與建議。
2. 點數在門市與線上互通的流程，包含退貨時點數怎麼處理。
3. 需要的系統類型，以及詢問廠商時要問的問題清單（至少 8 題）。
4. 三階段實施計畫，每階段寫工作內容與完成標準。
5. 五個本週就能開始的動作。
6. 成本項目與回本條件：用「固定成本 ÷ 每位會員增加的毛利」寫出算法，並用使用者提供的客單價與毛利率代入；沒有提供時列出需要的數字，不要自行假設。
不要指名特定廠商的價格或功能。`,
      user: data,
    };
  },
  limits: [
    '系統功能與價格請向廠商取得書面報價，模型沒有最新的廠商資料。',
    '蒐集手機號碼與消費紀錄屬於個人資料，需要告知用途並取得同意。',
  ],
};

// --- 峰值體驗 -----------------------------------------------------------

const peakFields = [
  { key: 'brand', label: '品牌與產業', kind: 'text', default: '小日子選物，生活雜貨電商' },
  {
    key: 'journey',
    label: '會員旅程情境',
    kind: 'textarea',
    rows: 3,
    default: '會員首次購買後收到包裹，到第二次回購之間的體驗',
  },
  {
    key: 'budget',
    label: '每月預算',
    kind: 'money',
    default: '15000',
    unit: '元',
    min: 0,
    max: 100000000,
  },
  {
    key: 'pain',
    label: '目前最大的落差',
    kind: 'text',
    default: '開箱時沒有驚喜，會員收到後就沒有後續互動',
    hint: '可以不填。',
  },
] as const satisfies readonly FieldSpec[];

export const peakExperience: AiToolSpec = {
  id: 'peak-experience',
  fields: peakFields,
  prompt(values) {
    required(values, peakFields, 'brand');
    required(values, peakFields, 'journey');
    const data = describe(peakFields, values, ['brand', 'journey', 'budget', 'pain']);
    return {
      system: `${BASE_RULES}
你依「峰終定律」（人對一段體驗的記憶，主要由最強烈的時刻與結尾決定）為品牌設計會員儀式感。
輸出：
1. 三到五個可以製造峰值的時刻，每個寫做法、執行時間點與單次成本。
2. 結尾體驗：旅程的最後一步要留下什麼印象。
3. 不要做的事：三個常見的反面做法，說明會破壞什麼感受。
4. 小、中、大三種預算做法（月預算以使用者填的為中等，其餘相對調整）。
5. 一份落地檢查清單。
舉例時只用泛稱的產業情境，不要編造具體品牌或數據。`,
      user: data,
    };
  },
  limits: ['這些做法是創意方向，不保證提升回購；請小量測試並追蹤會員的實際反應。'],
};

// --- 會員標籤系統 -------------------------------------------------------

const tagFields = [
  { key: 'industry', label: '產業', kind: 'text', default: '生活雜貨電商' },
  { key: 'products', label: '商品類型', kind: 'text', default: '香氛蠟燭、擴香、居家配件、禮盒' },
  {
    key: 'scenes',
    label: '銷售場景',
    kind: 'textarea',
    rows: 3,
    default: '官網自營、蝦皮商城、LINE 官方帳號促銷、實體快閃',
  },
  {
    key: 'format',
    label: '輸出格式',
    kind: 'select',
    default: 'table',
    options: [
      { value: 'table', label: '表格' },
      { value: 'csv', label: '逗號分隔（可貼進試算表）' },
    ],
  },
] as const satisfies readonly FieldSpec[];

export const memberTagSystem: AiToolSpec = {
  id: 'member-tag-system',
  fields: tagFields,
  prompt(values) {
    required(values, tagFields, 'industry');
    required(values, tagFields, 'products');
    const csv = readText(values, 'format') === 'csv';
    const data = describe(tagFields, values, ['industry', 'products', 'scenes']);
    return {
      system: `${BASE_RULES}
你負責設計會員標籤系統。
輸出：
1. 三層標籤架構：基本層（身分與來源）、行為層（瀏覽、購買、互動）、價值層（消費力與忠誠度）。每層列出標籤，每個標籤寫判斷條件與資料來源。
2. 命名規範，格式為「層級_類別_值」，附五個範例。
3. 三到五條自動化規則（觸發條件、動作）。
4. RFM（最近購買、購買頻率、消費金額）分群與標籤的對照。
${csv ? '5. 完整標籤清單用逗號分隔格式輸出，欄位為：標籤名稱,層級,類別,判斷條件,資料來源。第一行是欄位名稱。' : '5. 完整標籤清單用表格輸出，欄位為：標籤名稱、層級、類別、判斷條件、資料來源。'}
標籤要能用現有資料判斷；需要額外蒐集資料的，標註「需另外蒐集」。`,
      user: data,
    };
  },
  limits: [PRIVACY_LIMIT, '標籤太多會增加維護成本；建議先從最能影響行銷動作的 10 個開始。'],
};

// --- LINE 圖文選單 ------------------------------------------------------

const menuFields = [
  { key: 'brand', label: '品牌名稱', kind: 'text', default: '小日子選物' },
  {
    key: 'needs',
    label: '選單要達成的事',
    kind: 'textarea',
    rows: 3,
    default: '讓會員快速找到新品、查訂單、領優惠券、聯絡客服',
  },
  {
    key: 'campaign',
    label: '主打商品或活動',
    kind: 'text',
    default: '秋季香氛新品，會員 85 折',
    hint: '可以不填。',
  },
  {
    key: 'layout',
    label: '按鈕數量',
    kind: 'select',
    default: '6',
    options: [
      { value: '2', label: '2 格' },
      { value: '3', label: '3 格' },
      { value: '4', label: '4 格' },
      { value: '6', label: '6 格' },
    ],
  },
] as const satisfies readonly FieldSpec[];

export const lineRichMenu: AiToolSpec = {
  id: 'line-rich-menu',
  fields: menuFields,
  prompt(values) {
    required(values, menuFields, 'brand');
    required(values, menuFields, 'needs');
    const data = describe(menuFields, values, ['brand', 'needs', 'campaign', 'layout']);
    return {
      system: `${BASE_RULES}
你負責規劃 LINE 官方帳號的圖文選單。
輸出：
1. 依使用者指定的格數，用文字描述版面（每格的位置）。2 與 3 格適合單排，4 格為 2×2，6 格為 2×3；說明版型尺寸可參考 LINE 官方的圖文選單規格，請使用者以官方後台的最新規格為準。
2. 每個按鈕的標籤（6 字內）、點擊後的動作（開網址、傳訊息或領優惠券）與連結規劃，連結網址用「〔待補：網址〕」。
3. 按鈕順序的理由：最重要的放在左上。
4. 選單上方的聊天室選單文字（14 字內）。
5. 一個可以測試的假設，例如更換主打按鈕位置後比較點擊數。`,
      user: data,
    };
  },
  limits: ['LINE 圖文選單的尺寸與規則會更新，製作前請對照 LINE 官方後台的最新說明。'],
};

// --- 會員旅程（旅程地圖、新好友 7 日、購後複購） -------------------------

const journeyFields = [
  {
    key: 'kind',
    label: '要規劃的流程',
    kind: 'select',
    default: 'map',
    options: [
      { value: 'map', label: '客戶旅程地圖' },
      { value: 'welcome', label: 'LINE 新好友 7 日流程' },
      { value: 'repurchase', label: '購後複購流程' },
    ],
  },
  { key: 'brand', label: '品牌與產業', kind: 'text', default: '小日子選物，生活雜貨電商' },
  { key: 'product', label: '主打商品', kind: 'text', default: '香氛蠟燭、擴香' },
  {
    key: 'audience',
    label: '目標客群與管道',
    kind: 'textarea',
    rows: 3,
    default: '25 到 40 歲的上班族，主要從 Instagram 與蝦皮進來，再加入 LINE 官方帳號',
  },
  {
    key: 'cycle',
    label: '預期回購週期',
    kind: 'integer',
    default: '45',
    unit: '天',
    min: 1,
    max: 1000,
    hint: '複購流程用；其他流程可以不填。',
  },
  {
    key: 'friends',
    label: '每月新增好友數',
    kind: 'integer',
    default: '800',
    unit: '人',
    min: 0,
    max: 100000000,
    hint: '新好友流程用，可以不填。',
  },
] as const satisfies readonly FieldSpec[];

const journeyGuide: Record<string, string> = {
  map: `輸出客戶旅程地圖：依「認知、考慮、購買、使用、回購」五個階段，每階段列出接觸點、顧客的想法與痛點、可能的斷點，以及一個優化機會。最後列出最優先處理的三個斷點與原因。`,
  welcome: `輸出加入 LINE 好友後第 1 到第 7 天的流程，每天一則訊息，目的是用問題換取標籤。每則寫發送時機、訊息內文（80 字內）、快速回覆選項與對應的標籤。再補上：沒有回應時的分支做法、七天結束後的標籤收成表、4 到 5 組分眾條件、沉默好友的降頻與重啟規則，以及依每月新增好友數估算每月發送則數（有填人數時才算，並寫出算式）。`,
  repurchase: `輸出購買後的觸發式複購流程，依使用者的回購週期把時間點縮放，通常包含購買當天、收貨後、使用中、接近回購與逾期未回購五個時間點。每個時間點寫目的、LINE 文案（80 字內）、Email 主旨與簡訊（70 字內）、要追蹤的指標，以及可以加入的峰值體驗。`,
};

export const memberJourney: AiToolSpec = {
  id: 'member-journey',
  fields: journeyFields,
  prompt(values) {
    required(values, journeyFields, 'brand');
    required(values, journeyFields, 'product');
    const kind = readText(values, 'kind');
    const keys =
      kind === 'welcome'
        ? ['kind', 'brand', 'product', 'audience', 'friends']
        : kind === 'repurchase'
          ? ['kind', 'brand', 'product', 'audience', 'cycle']
          : ['kind', 'brand', 'product', 'audience'];
    const data = describe(journeyFields, values, keys);
    return {
      system: `${BASE_RULES}
你負責規劃會員旅程。
${journeyGuide[kind] ?? journeyGuide.map}
訊息稱呼用「{會員稱呼}」，沒有的資訊用「〔待補：…〕」標出。`,
      user: data,
    };
  },
  limits: [REVIEW_LIMIT, '旅程是依你填的資料推測，請用實際的後台數據與顧客訪談確認。'],
};

export const tools: readonly AiToolSpec[] = [
  membershipTiers,
  posLoyaltyPlan,
  peakExperience,
  memberTagSystem,
  lineRichMenu,
  memberJourney,
];
